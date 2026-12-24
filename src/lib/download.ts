/** Report failed exports in the current view and keep the server's download name. */
export async function downloadFile(url: string, fallbackName: string, signal?: AbortSignal) {
    const response = await fetch(url, {signal});
    const type = response.headers.get("content-type")?.split(";")[0];
    if (!response.ok || !["application/zip", "application/pdf", "application/octet-stream"].includes(type ?? "")) {
        throw new Error("Export failed");
    }

    const blob = await response.blob();
    if (!blob.size) throw new Error("Empty export");
    const filename = response.headers.get("content-disposition")?.match(/filename="([^"]+)"/i)?.[1];
    const link = document.createElement("a");
    const objectUrl = URL.createObjectURL(blob);
    link.href = objectUrl;
    link.download = filename || fallbackName;
    link.click();
    setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
}
