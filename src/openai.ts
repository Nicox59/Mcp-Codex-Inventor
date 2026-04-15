import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";

export type MultimodalProvider = "openai" | "ollama" | "claude";

const OPENAI_BASE_URL = process.env.OPENAI_BASE_URL?.replace(/\/$/, "") ?? "https://api.openai.com/v1";
const OPENAI_RESPONSES_URL = `${OPENAI_BASE_URL}/responses`;
const OLLAMA_BASE_URL = process.env.OLLAMA_BASE_URL?.replace(/\/$/, "") ?? "http://127.0.0.1:11434";
const OLLAMA_CHAT_URL = `${OLLAMA_BASE_URL}/api/chat`;
const ANTHROPIC_BASE_URL = process.env.ANTHROPIC_BASE_URL?.replace(/\/$/, "") ?? "https://api.anthropic.com/v1";
const ANTHROPIC_MESSAGES_URL = `${ANTHROPIC_BASE_URL}/messages`;
const ANTHROPIC_API_VERSION = "2023-06-01";
const POWERSHELL = "powershell.exe";

export type OpenAiImageDetail = "auto" | "low" | "high";

export type OpenAiPreparedImage = {
  originalFilePath: string;
  preparedFilePath: string;
  mediaType: string;
  detail: OpenAiImageDetail;
};

export type OpenAiPreparedReferenceImage = OpenAiPreparedImage & {
  source: string;
  sourceType: "local_path" | "url";
};

export type OpenAiUsageSummary = {
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
};

export type OpenAiStructuredResponseResult<T> = {
  responseId: string | null;
  model: string;
  outputText: string;
  parsed: T;
  usage: OpenAiUsageSummary | null;
  raw: unknown;
};

type OpenAiOutputTextChunk = {
  type?: string;
  text?: string;
};

type OpenAiOutputMessage = {
  type?: string;
  content?: OpenAiOutputTextChunk[];
};

type OpenAiResponsesApiResponse = {
  id?: string;
  model?: string;
  status?: string;
  error?: {
    message?: string;
  } | null;
  output?: OpenAiOutputMessage[];
  usage?: {
    input_tokens?: number;
    output_tokens?: number;
    total_tokens?: number;
  };
  incomplete_details?: unknown;
};

type OllamaChatMessage = {
  role: string;
  content: string;
  images?: string[];
};

type OllamaChatApiResponse = {
  model?: string;
  created_at?: string;
  message?: {
    role?: string;
    content?: string;
  };
  done?: boolean;
  done_reason?: string;
  prompt_eval_count?: number;
  eval_count?: number;
  error?: string;
};

type AnthropicContentBlock =
  | { type: "text"; text: string }
  | { type: "tool_use"; id: string; name: string; input: unknown };

type AnthropicMessagesApiResponse = {
  id?: string;
  type?: string;
  role?: string;
  model?: string;
  content?: AnthropicContentBlock[];
  stop_reason?: string;
  usage?: {
    input_tokens?: number;
    output_tokens?: number;
  };
  error?: {
    type?: string;
    message?: string;
  };
};

type AnthropicImageSourceBase64 = {
  type: "base64";
  media_type: string;
  data: string;
};

type AnthropicContentPart =
  | { type: "text"; text: string }
  | { type: "image"; source: AnthropicImageSourceBase64 };

type AnthropicMessage = {
  role: string;
  content: string | AnthropicContentPart[];
};

type GenericInputTextPart = {
  type?: string;
  text?: string;
};

type GenericInputImagePart = {
  type?: string;
  image_url?: string;
};

type GenericInputMessage = {
  role?: string;
  content?: string | Array<GenericInputTextPart | GenericInputImagePart>;
};

export function getMultimodalProvider(): MultimodalProvider {
  const configuredProvider = process.env.MULTIMODAL_PROVIDER?.trim().toLowerCase();
  if (configuredProvider === "openai" || configuredProvider === "ollama" || configuredProvider === "claude") {
    return configuredProvider;
  }

  return "ollama";
}

export function getDefaultMultimodalModel(provider = getMultimodalProvider()): string {
  const sharedOverride = process.env.MULTIMODAL_MODEL?.trim();
  if (sharedOverride) {
    return sharedOverride;
  }

  if (provider === "ollama") {
    return process.env.OLLAMA_MODEL?.trim() || "qwen3-vl:30b";
  }

  if (provider === "claude") {
    return process.env.ANTHROPIC_MODEL?.trim() || "claude-sonnet-4-6";
  }

  return process.env.OPENAI_MODEL?.trim() || "gpt-4.1";
}

export function isMultimodalProviderConfigured(provider = getMultimodalProvider()): boolean {
  if (provider === "ollama") {
    return true;
  }

  if (provider === "claude") {
    return Boolean(process.env.ANTHROPIC_API_KEY?.trim());
  }

  return Boolean(process.env.OPENAI_API_KEY?.trim());
}

function resolveUserPath(filePath: string): string {
  return path.isAbsolute(filePath) ? filePath : path.resolve(process.cwd(), filePath);
}

function getMimeTypeForFile(filePath: string): string | null {
  switch (path.extname(filePath).toLowerCase()) {
    case ".png":
      return "image/png";
    case ".jpg":
    case ".jpeg":
      return "image/jpeg";
    case ".webp":
      return "image/webp";
    case ".gif":
      return "image/gif";
    default:
      return null;
  }
}

function getExtensionForMimeType(mediaType: string | null): string {
  switch (mediaType?.toLowerCase()) {
    case "image/png":
      return ".png";
    case "image/jpeg":
      return ".jpg";
    case "image/webp":
      return ".webp";
    case "image/gif":
      return ".gif";
    case "image/bmp":
      return ".bmp";
    default:
      return ".img";
  }
}

function sanitizeFileStem(value: string): string {
  const sanitized = value.replace(/[^a-zA-Z0-9_-]+/g, "_").replace(/^_+|_+$/g, "");
  return sanitized || "reference";
}

function parseDataUrlBase64(dataUrl: string): string {
  const match = dataUrl.match(/^data:[^;]+;base64,(.+)$/i);
  if (!match) {
    throw new Error("La imagen multimodal no esta en formato data URL base64 compatible.");
  }

  return match[1];
}

function extractOutputText(response: OpenAiResponsesApiResponse): string {
  const chunks =
    response.output
      ?.filter((item) => item.type === "message")
      .flatMap((item) => item.content ?? [])
      .filter((item) => item.type === "output_text")
      .map((item) => item.text ?? "") ?? [];

  return chunks.join("").trim();
}

function normalizeInputMessages(input: unknown): OllamaChatMessage[] {
  if (!Array.isArray(input)) {
    throw new Error("La entrada multimodal debe ser un arreglo de mensajes.");
  }

  return input.map((message) => {
    const typedMessage = message as GenericInputMessage;
    const role = typeof typedMessage.role === "string" ? typedMessage.role : "user";

    if (typeof typedMessage.content === "string") {
      return {
        role,
        content: typedMessage.content,
      };
    }

    const contentParts = Array.isArray(typedMessage.content) ? typedMessage.content : [];
    const textParts: string[] = [];
    const images: string[] = [];

    for (const part of contentParts) {
      if (part && part.type === "input_text" && typeof (part as GenericInputTextPart).text === "string") {
        textParts.push((part as GenericInputTextPart).text ?? "");
      } else if (part && part.type === "input_image" && typeof (part as GenericInputImagePart).image_url === "string") {
        images.push(parseDataUrlBase64((part as GenericInputImagePart).image_url ?? ""));
      }
    }

    return {
      role,
      content: textParts.join("\n\n").trim(),
      ...(images.length > 0 ? { images } : {}),
    };
  });
}

function normalizeInputMessagesForAnthropic(input: unknown): AnthropicMessage[] {
  if (!Array.isArray(input)) {
    throw new Error("La entrada multimodal debe ser un arreglo de mensajes.");
  }

  return input.map((message) => {
    const typedMessage = message as GenericInputMessage;
    const role = typeof typedMessage.role === "string" ? typedMessage.role : "user";

    if (typeof typedMessage.content === "string") {
      return { role, content: typedMessage.content };
    }

    const contentParts = Array.isArray(typedMessage.content) ? typedMessage.content : [];
    const parts: AnthropicContentPart[] = [];

    for (const part of contentParts) {
      if (part && part.type === "input_text" && typeof (part as GenericInputTextPart).text === "string") {
        parts.push({ type: "text", text: (part as GenericInputTextPart).text ?? "" });
      } else if (part && part.type === "input_image" && typeof (part as GenericInputImagePart).image_url === "string") {
        const dataUrl = (part as GenericInputImagePart).image_url ?? "";
        const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/i);
        if (!match) {
          throw new Error("Formato de imagen no valido para Anthropic: se esperaba data URL base64.");
        }
        parts.push({
          type: "image",
          source: {
            type: "base64",
            media_type: match[1],
            data: match[2],
          },
        });
      }
    }

    return { role, content: parts };
  });
}

async function runPowerShell(script: string, timeoutMs = 120000): Promise<void> {
  const tempDir = await mkdtemp(path.join(os.tmpdir(), "mcp-codex-openai-"));
  const scriptPath = path.join(tempDir, "script.ps1");

  await writeFile(scriptPath, script, "utf8");

  try {
    await new Promise<void>((resolve, reject) => {
      const child = spawn(
        POWERSHELL,
        ["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-File", scriptPath],
        {
          stdio: ["ignore", "pipe", "pipe"],
          windowsHide: true,
        },
      );

      let stdout = "";
      let stderr = "";
      let timedOut = false;

      const timeout = setTimeout(() => {
        timedOut = true;
        child.kill("SIGTERM");
      }, timeoutMs);

      child.stdout.on("data", (chunk) => {
        stdout += chunk.toString();
      });

      child.stderr.on("data", (chunk) => {
        stderr += chunk.toString();
      });

      child.on("error", (error) => {
        clearTimeout(timeout);
        reject(error);
      });

      child.on("close", (code) => {
        clearTimeout(timeout);

        if (timedOut) {
          reject(new Error("Timeout convirtiendo imagen para la revision multimodal."));
          return;
        }

        if ((code ?? -1) !== 0) {
          const details = [stdout.trim(), stderr.trim()].filter(Boolean).join("\n");
          reject(new Error(details || "Fallo la conversion de imagen para la revision multimodal."));
          return;
        }

        resolve();
      });
    });
  } finally {
    await rm(tempDir, { recursive: true, force: true });
  }
}

async function convertBmpToPng(sourcePath: string, targetPath: string): Promise<void> {
  const escapedSourcePath = sourcePath.replace(/'/g, "''");
  const escapedTargetPath = targetPath.replace(/'/g, "''");

  await runPowerShell(`
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$sourcePath = '${escapedSourcePath}'
$targetPath = '${escapedTargetPath}'

$image = [System.Drawing.Image]::FromFile($sourcePath)
try {
  $image.Save($targetPath, [System.Drawing.Imaging.ImageFormat]::Png)
} finally {
  $image.Dispose()
}
`);
}

export async function prepareImageForOpenAi(
  filePath: string,
  options?: {
    outputDir?: string;
    detail?: OpenAiImageDetail;
  },
): Promise<OpenAiPreparedImage> {
  const resolvedFilePath = resolveUserPath(filePath);
  const detail = options?.detail ?? "auto";
  const existingMimeType = getMimeTypeForFile(resolvedFilePath);

  if (existingMimeType) {
    return {
      originalFilePath: resolvedFilePath,
      preparedFilePath: resolvedFilePath,
      mediaType: existingMimeType,
      detail,
    };
  }

  const extension = path.extname(resolvedFilePath).toLowerCase();
  if ((extension !== ".bmp") && (extension !== ".dib")) {
    throw new Error(`Formato de imagen no soportado para revision multimodal: ${extension || "desconocido"}.`);
  }

  const outputDir = resolveUserPath(options?.outputDir ?? path.dirname(resolvedFilePath));
  await mkdir(outputDir, { recursive: true });

  const preparedFilePath = path.join(outputDir, `${path.parse(resolvedFilePath).name}.png`);
  await convertBmpToPng(resolvedFilePath, preparedFilePath);

  return {
    originalFilePath: resolvedFilePath,
    preparedFilePath,
    mediaType: "image/png",
    detail,
  };
}

export async function prepareReferenceImageForOpenAi(
  source: string,
  options?: {
    outputDir?: string;
    detail?: OpenAiImageDetail;
    fileStem?: string;
  },
): Promise<OpenAiPreparedReferenceImage> {
  const trimmedSource = source.trim();

  if (/^https?:\/\//i.test(trimmedSource)) {
    const outputDir = resolveUserPath(options?.outputDir ?? await mkdtemp(path.join(os.tmpdir(), "mcp-codex-openai-ref-")));
    await mkdir(outputDir, { recursive: true });

    const response = await fetch(trimmedSource);
    if (!response.ok) {
      throw new Error(`No pude descargar la imagen de referencia ${trimmedSource}: HTTP ${response.status}.`);
    }

    const contentType = response.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase() ?? null;
    if (contentType && !contentType.startsWith("image/")) {
      throw new Error(`La URL ${trimmedSource} no devolvio una imagen valida (${contentType}).`);
    }

    const extensionFromUrl = path.extname(new URL(trimmedSource).pathname);
    const extension = extensionFromUrl || getExtensionForMimeType(contentType);
    const fileStem = sanitizeFileStem(options?.fileStem ?? path.parse(new URL(trimmedSource).pathname).name ?? "reference_url");
    const downloadedFilePath = path.join(outputDir, `${fileStem}${extension}`);
    const bytes = Buffer.from(await response.arrayBuffer());
    await writeFile(downloadedFilePath, bytes);

    const prepared = await prepareImageForOpenAi(downloadedFilePath, options);
    return {
      ...prepared,
      source: trimmedSource,
      sourceType: "url",
    };
  }

  const prepared = await prepareImageForOpenAi(trimmedSource, options);
  return {
    ...prepared,
    source: resolveUserPath(trimmedSource),
    sourceType: "local_path",
  };
}

export async function buildInputImageItem(
  preparedImage: OpenAiPreparedImage,
): Promise<{ type: "input_image"; image_url: string }> {
  const bytes = await readFile(preparedImage.preparedFilePath);
  const base64 = bytes.toString("base64");

  return {
    type: "input_image",
    image_url: `data:${preparedImage.mediaType};base64,${base64}`,
  };
}

export async function createStructuredOpenAiResponse<T>(
  options: {
    model: string;
    instructions?: string;
    input: unknown;
    schemaName: string;
    schema: Record<string, unknown>;
    maxOutputTokens?: number;
    timeoutMs?: number;
  },
): Promise<OpenAiStructuredResponseResult<T>> {
  const provider = getMultimodalProvider();

  if (provider === "ollama") {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), options.timeoutMs ?? 120000);

    try {
      const normalizedMessages = normalizeInputMessages(options.input);
      const response = await fetch(OLLAMA_CHAT_URL, {
        method: "POST",
        headers: {
          "content-type": "application/json",
        },
        body: JSON.stringify({
          model: options.model || getDefaultMultimodalModel("ollama"),
          messages: [
            ...(options.instructions
              ? [
                {
                  role: "system",
                  content: options.instructions,
                },
              ]
              : []),
            ...normalizedMessages.map((message) => ({
              role: message.role,
              content: [
                message.content,
                "Responde solo con JSON valido que cumpla exactamente este schema:",
                JSON.stringify(options.schema),
              ]
                .filter(Boolean)
                .join("\n\n"),
              ...(message.images && message.images.length > 0 ? { images: message.images } : {}),
            })),
          ],
          format: options.schema,
          stream: false,
          options: {
            temperature: 0,
          },
        }),
        signal: controller.signal,
      });

      const payload = (await response.json()) as OllamaChatApiResponse;

      if (!response.ok) {
        throw new Error(payload.error ?? `Ollama devolvio HTTP ${response.status}.`);
      }

      if (payload.error) {
        throw new Error(payload.error);
      }

      const outputText = payload.message?.content?.trim() ?? "";
      if (!outputText) {
        throw new Error("Ollama no devolvio texto estructurado para la revision multimodal.");
      }

      return {
        responseId: payload.created_at ?? null,
        model: payload.model ?? options.model,
        outputText,
        parsed: JSON.parse(outputText) as T,
        usage:
          typeof payload.prompt_eval_count === "number" && typeof payload.eval_count === "number"
            ? {
              inputTokens: payload.prompt_eval_count,
              outputTokens: payload.eval_count,
              totalTokens: payload.prompt_eval_count + payload.eval_count,
            }
            : null,
        raw: payload,
      };
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") {
        throw new Error("Timeout llamando a Ollama para la revision multimodal.");
      }

      throw error;
    } finally {
      clearTimeout(timeout);
    }
  }

  if (provider === "claude") {
    const apiKey = process.env.ANTHROPIC_API_KEY?.trim();
    if (!apiKey) {
      throw new Error("Falta ANTHROPIC_API_KEY para usar la revision multimodal con Claude.");
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), options.timeoutMs ?? 120000);

    try {
      const anthropicMessages = normalizeInputMessagesForAnthropic(options.input);
      const response = await fetch(ANTHROPIC_MESSAGES_URL, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-api-key": apiKey,
          "anthropic-version": ANTHROPIC_API_VERSION,
        },
        body: JSON.stringify({
          model: options.model || getDefaultMultimodalModel("claude"),
          max_tokens: options.maxOutputTokens ?? 4096,
          ...(options.instructions ? { system: options.instructions } : {}),
          messages: anthropicMessages,
          tools: [
            {
              name: "respond_with_json",
              description: "Responde con datos estructurados JSON segun el schema indicado.",
              input_schema: {
                type: "object",
                ...options.schema,
              },
            },
          ],
          tool_choice: { type: "any" },
        }),
        signal: controller.signal,
      });

      const payload = (await response.json()) as AnthropicMessagesApiResponse;

      if (!response.ok) {
        throw new Error(payload.error?.message ?? `Claude devolvio HTTP ${response.status}.`);
      }

      if (payload.error?.message) {
        throw new Error(payload.error.message);
      }

      const toolUseBlock = payload.content?.find(
        (block): block is Extract<AnthropicContentBlock, { type: "tool_use" }> => block.type === "tool_use",
      );

      if (!toolUseBlock) {
        const textBlock = payload.content?.find(
          (block): block is Extract<AnthropicContentBlock, { type: "text" }> => block.type === "text",
        );
        if (!textBlock?.text) {
          throw new Error("Claude no devolvio datos estructurados para la revision multimodal.");
        }
        const outputText = textBlock.text.trim();
        return {
          responseId: payload.id ?? null,
          model: payload.model ?? options.model,
          outputText,
          parsed: JSON.parse(outputText) as T,
          usage:
            typeof payload.usage?.input_tokens === "number" && typeof payload.usage?.output_tokens === "number"
              ? {
                inputTokens: payload.usage.input_tokens,
                outputTokens: payload.usage.output_tokens,
                totalTokens: payload.usage.input_tokens + payload.usage.output_tokens,
              }
              : null,
          raw: payload,
        };
      }

      const outputText = JSON.stringify(toolUseBlock.input);
      return {
        responseId: payload.id ?? null,
        model: payload.model ?? options.model,
        outputText,
        parsed: toolUseBlock.input as T,
        usage:
          typeof payload.usage?.input_tokens === "number" && typeof payload.usage?.output_tokens === "number"
            ? {
              inputTokens: payload.usage.input_tokens,
              outputTokens: payload.usage.output_tokens,
              totalTokens: payload.usage.input_tokens + payload.usage.output_tokens,
            }
            : null,
        raw: payload,
      };
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") {
        throw new Error("Timeout llamando a Claude para la revision multimodal.");
      }
      throw error;
    } finally {
      clearTimeout(timeout);
    }
  }

  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error("Falta OPENAI_API_KEY para usar la revision multimodal con OpenAI.");
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), options.timeoutMs ?? 120000);

  try {
    const response = await fetch(OPENAI_RESPONSES_URL, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: options.model,
        instructions: options.instructions,
        input: options.input,
        max_output_tokens: options.maxOutputTokens,
        text: {
          format: {
            type: "json_schema",
            name: options.schemaName,
            strict: true,
            schema: options.schema,
          },
        },
      }),
      signal: controller.signal,
    });

    const payload = (await response.json()) as OpenAiResponsesApiResponse;

    if (!response.ok) {
      throw new Error(payload.error?.message ?? `OpenAI devolvio HTTP ${response.status}.`);
    }

    if (payload.error?.message) {
      throw new Error(payload.error.message);
    }

    if (payload.status && payload.status !== "completed") {
      throw new Error(
        `La respuesta multimodal no termino correctamente (status: ${payload.status}). ${JSON.stringify(payload.incomplete_details ?? {})}`,
      );
    }

    const outputText = extractOutputText(payload);
    if (!outputText) {
      throw new Error("OpenAI no devolvio texto estructurado para la revision multimodal.");
    }

    return {
      responseId: payload.id ?? null,
      model: payload.model ?? options.model,
      outputText,
      parsed: JSON.parse(outputText) as T,
      usage:
        typeof payload.usage?.input_tokens === "number" &&
          typeof payload.usage?.output_tokens === "number" &&
          typeof payload.usage?.total_tokens === "number"
          ? {
            inputTokens: payload.usage.input_tokens,
            outputTokens: payload.usage.output_tokens,
            totalTokens: payload.usage.total_tokens,
          }
          : null,
      raw: payload,
    };
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      throw new Error("Timeout llamando a OpenAI para la revision multimodal.");
    }

    throw error;
  } finally {
    clearTimeout(timeout);
  }
}
