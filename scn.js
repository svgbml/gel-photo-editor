'use strict';
// Reads .scn, the files of Bio-Rad Image Lab: parts of text and one part with the picture, 16 bits per point and not compressed.
// There is no public description. This follows from real files, which give exactly the values of the TIFF that Image Lab exports.
const Scn = {
  text: (bytes) => new TextDecoder('latin1').decode(bytes),
  isScn: (bytes) => /^MIME-Version[^]*Image Lab Image File/.test(Scn.text(bytes.subarray(0, 1000))),
  read(buffer) { // returns the same as Tiff.read
    const bytes = new Uint8Array(buffer), head = Scn.text(bytes.subarray(0, 1e5)), part = head.indexOf('Content-Description: ImageData'), from = head.indexOf('\r\n\r\n', part) + 4;
    const length = Number(head.slice(0, from).match(/Content-Length: *(\d+)(?![^]*Content-Length)/i)?.[1]), info = Scn.text(bytes.subarray(from + length)), size = info.match(/<size_pix [^>]*>/)?.[0] ?? '';
    const [w, h] = ['width', 'height'].map((k) => Number(size.match(`${k}="(\\d+)"`)?.[1]));
    if (part < 0 || !length || !w || !h || from + length > bytes.length) throw new TiffError('broken');
    if (length !== w * h * 2) throw new TiffError('kind');
    const v = new DataView(buffer, from, length), little = !/<endian>\s*big/i.test(info), white = /<image [^>]*zero_is="white"/.test(info), data = new Uint16Array(w * h);
    for (let i = 0; i < data.length; i++) { const a = v.getUint16(i * 2, little); data[i] = white ? 65535 - a : a; }
    return { w, h, channels: 1, data, bits: 16, float: false };
  },
};
globalThis.Scn = Scn;
