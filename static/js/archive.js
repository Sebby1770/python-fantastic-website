/* A small ZIP writer for this kit's fixed, flat, UTF-8 filenames.
   Files are stored uncompressed, including the already compressed PNG. */
function kitArchive(files) {
  const encode = (value) => new TextEncoder().encode(value);
  const pieces = [];
  const directory = [];
  let offset = 0;

  function crc32(bytes) {
    let crc = -1;
    for (const byte of bytes) {
      crc ^= byte;
      for (let n = 0; n < 8; n++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
    return (crc ^ -1) >>> 0;
  }
  function header(length, signature) {
    const view = new DataView(new ArrayBuffer(length));
    view.setUint32(0, signature, true);
    return view;
  }

  for (const [file, content] of Object.entries(files)) {
    const name = encode(file);
    const bytes = typeof content === "string" ? encode(content) : content;
    const local = header(30, 0x04034b50);
    local.setUint16(4, 20, true);
    local.setUint16(6, 0x800, true);
    local.setUint16(12, 33, true); // Fixed 1980-01-01 for repeatable exports.
    local.setUint32(14, crc32(bytes), true);
    local.setUint32(18, bytes.length, true);
    local.setUint32(22, bytes.length, true);
    local.setUint16(26, name.length, true);
    pieces.push(local, name, bytes);

    const entry = header(46, 0x02014b50);
    entry.setUint16(4, 20, true);
    new Uint8Array(entry.buffer).set(new Uint8Array(local.buffer, 4), 6);
    entry.setUint32(42, offset, true);
    directory.push(entry, name);
    offset += local.byteLength + name.length + bytes.length;
  }

  const end = header(22, 0x06054b50);
  const count = Object.keys(files).length;
  end.setUint16(8, count, true);
  end.setUint16(10, count, true);
  end.setUint32(12, directory.reduce((sum, block) => sum + block.byteLength, 0), true);
  end.setUint32(16, offset, true);
  return new Blob([...pieces, ...directory, end], { type: "application/zip" });
}
