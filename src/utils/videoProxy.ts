const HF_HOST = "https://huggingface.co";
const PROXY_PATH = "/api/hf-proxy?url=";

export function toHfProxyUrl(url: string): string {
  if (!url) return url;
  if (url.startsWith(PROXY_PATH)) return url;
  if (!url.startsWith(HF_HOST)) return url;
  return `${PROXY_PATH}${encodeURIComponent(url)}`;
}
