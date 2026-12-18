// 파일 → {name, mime, b64, size}
export function readFile(file) { return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res({ name: file.name, mime: file.type, size: file.size, b64: String(r.result).split(',')[1] }); r.onerror = rej; r.readAsDataURL(file); }); }
