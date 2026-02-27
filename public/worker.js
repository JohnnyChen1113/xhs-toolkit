"use strict";

// ============================================================
// 1. Gilbert Space-Filling Curve Generator
// ============================================================

function generateGilbertCurve(width, height) {
  const coordinates = [];
  if (width >= height) {
    generate2d(0, 0, width, 0, 0, height, coordinates);
  } else {
    generate2d(0, 0, 0, height, width, 0, coordinates);
  }
  return coordinates;
}

function generate2d(x, y, ax, ay, bx, by, coordinates) {
  const w = Math.abs(ax + ay);
  const h = Math.abs(bx + by);
  const dax = Math.sign(ax), day = Math.sign(ay);
  const dbx = Math.sign(bx), dby = Math.sign(by);

  if (h === 1) {
    for (let i = 0; i < w; i++) {
      coordinates.push([x, y]);
      x += dax;
      y += day;
    }
    return;
  }
  if (w === 1) {
    for (let i = 0; i < h; i++) {
      coordinates.push([x, y]);
      x += dbx;
      y += dby;
    }
    return;
  }

  let ax2 = Math.floor(ax / 2), ay2 = Math.floor(ay / 2);
  let bx2 = Math.floor(bx / 2), by2 = Math.floor(by / 2);
  const w2 = Math.abs(ax2 + ay2);
  const h2 = Math.abs(bx2 + by2);

  if (2 * w > 3 * h) {
    if ((w2 % 2) && (w > 2)) {
      ax2 += dax;
      ay2 += day;
    }
    generate2d(x, y, ax2, ay2, bx, by, coordinates);
    generate2d(x + ax2, y + ay2, ax - ax2, ay - ay2, bx, by, coordinates);
  } else {
    if ((h2 % 2) && (h > 2)) {
      bx2 += dbx;
      by2 += dby;
    }
    generate2d(x, y, bx2, by2, ax2, ay2, coordinates);
    generate2d(x + bx2, y + by2, ax, ay, bx - bx2, by - by2, coordinates);
    generate2d(
      x + (ax - dax) + (bx2 - dbx),
      y + (ay - day) + (by2 - dby),
      -bx2, -by2,
      -(ax - ax2), -(ay - ay2),
      coordinates
    );
  }
}

// ============================================================
// 2. MD5 Implementation (for key-based modes)
// ============================================================

var md5 = (function () {
  function safeAdd(x, y) {
    var lsw = (x & 0xffff) + (y & 0xffff);
    var msw = (x >> 16) + (y >> 16) + (lsw >> 16);
    return (msw << 16) | (lsw & 0xffff);
  }
  function bitRotateLeft(num, cnt) {
    return (num << cnt) | (num >>> (32 - cnt));
  }
  function md5cmn(q, a, b, x, s, t) {
    return safeAdd(bitRotateLeft(safeAdd(safeAdd(a, q), safeAdd(x, t)), s), b);
  }
  function md5ff(a, b, c, d, x, s, t) {
    return md5cmn((b & c) | (~b & d), a, b, x, s, t);
  }
  function md5gg(a, b, c, d, x, s, t) {
    return md5cmn((b & d) | (c & ~d), a, b, x, s, t);
  }
  function md5hh(a, b, c, d, x, s, t) {
    return md5cmn(b ^ c ^ d, a, b, x, s, t);
  }
  function md5ii(a, b, c, d, x, s, t) {
    return md5cmn(c ^ (b | ~d), a, b, x, s, t);
  }
  function binlMD5(x, len) {
    x[len >> 5] |= 0x80 << (len % 32);
    x[(((len + 64) >>> 9) << 4) + 14] = len;
    var a = 1732584193, b = -271733879, c = -1732584194, d = 271733878;
    for (var i = 0; i < x.length; i += 16) {
      var olda = a, oldb = b, oldc = c, oldd = d;
      a = md5ff(a, b, c, d, x[i], 7, -680876936);
      d = md5ff(d, a, b, c, x[i + 1], 12, -389564586);
      c = md5ff(c, d, a, b, x[i + 2], 17, 606105819);
      b = md5ff(b, c, d, a, x[i + 3], 22, -1044525330);
      a = md5ff(a, b, c, d, x[i + 4], 7, -176418897);
      d = md5ff(d, a, b, c, x[i + 5], 12, 1200080426);
      c = md5ff(c, d, a, b, x[i + 6], 17, -1473231341);
      b = md5ff(b, c, d, a, x[i + 7], 22, -45705983);
      a = md5ff(a, b, c, d, x[i + 8], 7, 1770035416);
      d = md5ff(d, a, b, c, x[i + 9], 12, -1958414417);
      c = md5ff(c, d, a, b, x[i + 10], 17, -42063);
      b = md5ff(b, c, d, a, x[i + 11], 22, -1990404162);
      a = md5ff(a, b, c, d, x[i + 12], 7, 1804603682);
      d = md5ff(d, a, b, c, x[i + 13], 12, -40341101);
      c = md5ff(c, d, a, b, x[i + 14], 17, -1502002290);
      b = md5ff(b, c, d, a, x[i + 15], 22, 1236535329);
      a = md5gg(a, b, c, d, x[i + 1], 5, -165796510);
      d = md5gg(d, a, b, c, x[i + 6], 9, -1069501632);
      c = md5gg(c, d, a, b, x[i + 11], 14, 643717713);
      b = md5gg(b, c, d, a, x[i], 20, -373897302);
      a = md5gg(a, b, c, d, x[i + 5], 5, -701558691);
      d = md5gg(d, a, b, c, x[i + 10], 9, 38016083);
      c = md5gg(c, d, a, b, x[i + 15], 14, -660478335);
      b = md5gg(b, c, d, a, x[i + 4], 20, -405537848);
      a = md5gg(a, b, c, d, x[i + 9], 5, 568446438);
      d = md5gg(d, a, b, c, x[i + 14], 9, -1019803690);
      c = md5gg(c, d, a, b, x[i + 3], 14, -187363961);
      b = md5gg(b, c, d, a, x[i + 8], 20, 1163531501);
      a = md5gg(a, b, c, d, x[i + 13], 5, -1444681467);
      d = md5gg(d, a, b, c, x[i + 2], 9, -51403784);
      c = md5gg(c, d, a, b, x[i + 7], 14, 1735328473);
      b = md5gg(b, c, d, a, x[i + 12], 20, -1926607734);
      a = md5hh(a, b, c, d, x[i + 5], 4, -378558);
      d = md5hh(d, a, b, c, x[i + 8], 11, -2022574463);
      c = md5hh(c, d, a, b, x[i + 11], 16, 1839030562);
      b = md5hh(b, c, d, a, x[i + 14], 23, -35309556);
      a = md5hh(a, b, c, d, x[i + 1], 4, -1530992060);
      d = md5hh(d, a, b, c, x[i + 4], 11, 1272893353);
      c = md5hh(c, d, a, b, x[i + 7], 16, -155497632);
      b = md5hh(b, c, d, a, x[i + 10], 23, -1094730640);
      a = md5hh(a, b, c, d, x[i + 13], 4, 681279174);
      d = md5hh(d, a, b, c, x[i], 11, -358537222);
      c = md5hh(c, d, a, b, x[i + 3], 16, -722521979);
      b = md5hh(b, c, d, a, x[i + 6], 23, 76029189);
      a = md5hh(a, b, c, d, x[i + 9], 4, -640364487);
      d = md5hh(d, a, b, c, x[i + 12], 11, -421815835);
      c = md5hh(c, d, a, b, x[i + 15], 16, 530742520);
      b = md5hh(b, c, d, a, x[i + 2], 23, -995338651);
      a = md5ii(a, b, c, d, x[i], 6, -198630844);
      d = md5ii(d, a, b, c, x[i + 7], 10, 1126891415);
      c = md5ii(c, d, a, b, x[i + 14], 15, -1416354905);
      b = md5ii(b, c, d, a, x[i + 5], 21, -57434055);
      a = md5ii(a, b, c, d, x[i + 12], 6, 1700485571);
      d = md5ii(d, a, b, c, x[i + 3], 10, -1894986606);
      c = md5ii(c, d, a, b, x[i + 10], 15, -1051523);
      b = md5ii(b, c, d, a, x[i + 1], 21, -2054922799);
      a = md5ii(a, b, c, d, x[i + 8], 6, 1873313359);
      d = md5ii(d, a, b, c, x[i + 15], 10, -30611744);
      c = md5ii(c, d, a, b, x[i + 6], 15, -1560198380);
      b = md5ii(b, c, d, a, x[i + 13], 21, 1309151649);
      a = md5ii(a, b, c, d, x[i + 4], 6, -145523070);
      d = md5ii(d, a, b, c, x[i + 11], 10, -1120210379);
      c = md5ii(c, d, a, b, x[i + 2], 15, 718787259);
      b = md5ii(b, c, d, a, x[i + 9], 21, -343485551);
      a = safeAdd(a, olda);
      b = safeAdd(b, oldb);
      c = safeAdd(c, oldc);
      d = safeAdd(d, oldd);
    }
    return [a, b, c, d];
  }
  function str2binl(str) {
    var bin = [];
    var mask = (1 << 8) - 1;
    for (var i = 0; i < str.length * 8; i += 8) {
      bin[i >> 5] |= (str.charCodeAt(i / 8) & mask) << (i % 32);
    }
    return bin;
  }
  function binl2hex(binarray) {
    var hexTab = "0123456789abcdef";
    var str = "";
    for (var i = 0; i < binarray.length * 32; i += 8) {
      str += hexTab.charAt((binarray[i >> 5] >>> (i % 32)) & 0xf) +
             hexTab.charAt((binarray[i >> 5] >>> ((i % 32) + 4)) & 0xf);
    }
    return str;
  }
  return function (string) {
    return binl2hex(binlMD5(str2binl(string), string.length * 8));
  };
})();

// ============================================================
// 3. MD5-based Array Shuffler (Fisher-Yates with MD5 PRNG)
// ============================================================

function amess(arrlength, key) {
  var arr = new Array(arrlength);
  for (var i = 0; i < arrlength; i++) arr[i] = i;
  for (var i = arrlength - 1; i > 0; i -= 1) {
    var rand = parseInt(md5(key + i.toString()).substr(0, 7), 16) % (i + 1);
    var tmp = arr[rand];
    arr[rand] = arr[i];
    arr[i] = tmp;
  }
  return arr;
}

// ============================================================
// 4. Logistic Map Chaos Generator (for PicEncrypt modes)
// ============================================================

function produceLogistic(x1, n) {
  var l = new Array(n);
  var x = x1;
  l[0] = [x, 0];
  for (var i = 1; i < n; i++) {
    x = 3.9999999 * x * (1 - x);
    l[i] = [x, i];
  }
  return l;
}

function logisticSort(a, b) {
  return a[0] - b[0];
}

// ============================================================
// 5. XFQ Mode (小番茄混淆) - Keyless, Gilbert Curve
// ============================================================

function encryptXFQ(imgData, width, height) {
  var curve = generateGilbertCurve(width, height);
  var n = width * height;
  var offset = Math.round((Math.sqrt(5) - 1) / 2 * n);
  var result = new Uint8ClampedArray(imgData.length);
  for (var i = 0; i < n; i++) {
    var oldXY = curve[i];
    var newXY = curve[(i + offset) % n];
    var oldP = (oldXY[0] + oldXY[1] * width) << 2;
    var newP = (newXY[0] + newXY[1] * width) << 2;
    result[newP]     = imgData[oldP];
    result[newP + 1] = imgData[oldP + 1];
    result[newP + 2] = imgData[oldP + 2];
    result[newP + 3] = imgData[oldP + 3];
  }
  return { data: result, width: width, height: height };
}

function decryptXFQ(imgData, width, height) {
  var curve = generateGilbertCurve(width, height);
  var n = width * height;
  var offset = Math.round((Math.sqrt(5) - 1) / 2 * n);
  var result = new Uint8ClampedArray(imgData.length);
  for (var i = 0; i < n; i++) {
    var oldXY = curve[i];
    var newXY = curve[(i + offset) % n];
    var oldP = (oldXY[0] + oldXY[1] * width) << 2;
    var newP = (newXY[0] + newXY[1] * width) << 2;
    result[oldP]     = imgData[newP];
    result[oldP + 1] = imgData[newP + 1];
    result[oldP + 2] = imgData[newP + 2];
    result[oldP + 3] = imgData[newP + 3];
  }
  return { data: result, width: width, height: height };
}

function encryptXFQMultiple(imgData, width, height, count) {
  var curve = generateGilbertCurve(width, height);
  var n = width * height;
  var baseOffset = Math.round((Math.sqrt(5) - 1) / 2 * n);
  var totalOffset = (baseOffset * count) % n;
  var result = new Uint8ClampedArray(imgData.length);
  for (var i = 0; i < n; i++) {
    var oldXY = curve[i];
    var newXY = curve[(i + totalOffset) % n];
    var oldP = (oldXY[0] + oldXY[1] * width) << 2;
    var newP = (newXY[0] + newXY[1] * width) << 2;
    result[newP]     = imgData[oldP];
    result[newP + 1] = imgData[oldP + 1];
    result[newP + 2] = imgData[oldP + 2];
    result[newP + 3] = imgData[oldP + 3];
  }
  return { data: result, width: width, height: height };
}

function decryptXFQMultiple(imgData, width, height, count) {
  var curve = generateGilbertCurve(width, height);
  var n = width * height;
  var baseOffset = Math.round((Math.sqrt(5) - 1) / 2 * n);
  var totalOffset = (baseOffset * count) % n;
  var result = new Uint8ClampedArray(imgData.length);
  for (var i = 0; i < n; i++) {
    var oldXY = curve[i];
    var newXY = curve[(i + totalOffset) % n];
    var oldP = (oldXY[0] + oldXY[1] * width) << 2;
    var newP = (newXY[0] + newXY[1] * width) << 2;
    result[oldP]     = imgData[newP];
    result[oldP + 1] = imgData[newP + 1];
    result[oldP + 2] = imgData[newP + 2];
    result[oldP + 3] = imgData[newP + 3];
  }
  return { data: result, width: width, height: height };
}

// ============================================================
// 6. Block Shuffle Mode (方块混淆) - Key-based, NxN blocks
// ============================================================

function encryptBlock(imgData, width, height, key, sx, sy) {
  sx = sx || 32;
  sy = sy || 32;
  var wid = width, hit = height;
  while (wid % sx > 0) wid++;
  while (hit % sy > 0) hit++;
  var ssx = wid / sx;
  var ssy = hit / sy;

  // Expand to padded dimensions
  var expanded = new Uint8ClampedArray(wid * hit * 4);
  for (var yy = 0; yy < hit; yy++) {
    for (var xx = 0; xx < wid; xx++) {
      var origX = xx % width;
      var origY = yy % height;
      var srcIdx = (origY * width + origX) << 2;
      var dstIdx = (yy * wid + xx) << 2;
      expanded[dstIdx]     = imgData[srcIdx];
      expanded[dstIdx + 1] = imgData[srcIdx + 1];
      expanded[dstIdx + 2] = imgData[srcIdx + 2];
      expanded[dstIdx + 3] = imgData[srcIdx + 3];
    }
  }

  var result = new Uint8ClampedArray(wid * hit * 4);
  var xl = amess(sx, key);
  var yl = amess(sy, key);

  for (var i = 0; i < wid; i++) {
    for (var j = 0; j < hit; j++) {
      var m = i, n = j;
      m = (xl[((n / ssy) | 0) % sx] * ssx + m) % wid;
      m = xl[(m / ssx) | 0] * ssx + m % ssx;
      n = (yl[((m / ssx) | 0) % sy] * ssy + n) % hit;
      n = yl[(n / ssy) | 0] * ssy + n % ssy;
      var srcP = (m + n * wid) << 2;
      var dstP = (i + j * wid) << 2;
      result[dstP]     = expanded[srcP];
      result[dstP + 1] = expanded[srcP + 1];
      result[dstP + 2] = expanded[srcP + 2];
      result[dstP + 3] = expanded[srcP + 3];
    }
  }
  return { data: result, width: wid, height: hit };
}

function decryptBlock(imgData, width, height, key, sx, sy) {
  sx = sx || 32;
  sy = sy || 32;
  var wid = width, hit = height;
  // For decryption, dimensions should already be padded
  var ssx = wid / sx;
  var ssy = hit / sy;

  var result = new Uint8ClampedArray(wid * hit * 4);
  var xl = amess(sx, key);
  var yl = amess(sy, key);

  for (var i = 0; i < wid; i++) {
    for (var j = 0; j < hit; j++) {
      var m = i, n = j;
      m = (xl[((n / ssy) | 0) % sx] * ssx + m) % wid;
      m = xl[(m / ssx) | 0] * ssx + m % ssx;
      n = (yl[((m / ssx) | 0) % sy] * ssy + n) % hit;
      n = yl[(n / ssy) | 0] * ssy + n % ssy;
      var srcP = (i + j * wid) << 2;
      var dstP = (m + n * wid) << 2;
      result[dstP]     = imgData[srcP];
      result[dstP + 1] = imgData[srcP + 1];
      result[dstP + 2] = imgData[srcP + 2];
      result[dstP + 3] = imgData[srcP + 3];
    }
  }
  return { data: result, width: wid, height: hit };
}

// ============================================================
// 7. Per-Pixel Mode (逐像素混淆) - Key-based
// ============================================================

function encryptPixel(imgData, width, height, key) {
  var xl = amess(width, key);
  var yl = amess(height, key);
  var result = new Uint8ClampedArray(imgData.length);
  for (var i = 0; i < width; i++) {
    for (var j = 0; j < height; j++) {
      var m = i, n = j;
      m = (xl[j % width] + m) % width;
      m = xl[m];
      n = (yl[m % height] + n) % height;
      n = yl[n];
      var srcP = (m + n * width) << 2;
      var dstP = (i + j * width) << 2;
      result[dstP]     = imgData[srcP];
      result[dstP + 1] = imgData[srcP + 1];
      result[dstP + 2] = imgData[srcP + 2];
      result[dstP + 3] = imgData[srcP + 3];
    }
  }
  return { data: result, width: width, height: height };
}

function decryptPixel(imgData, width, height, key) {
  var xl = amess(width, key);
  var yl = amess(height, key);
  var result = new Uint8ClampedArray(imgData.length);
  for (var i = 0; i < width; i++) {
    for (var j = 0; j < height; j++) {
      var m = i, n = j;
      m = (xl[j % width] + m) % width;
      m = xl[m];
      n = (yl[m % height] + n) % height;
      n = yl[n];
      var srcP = (i + j * width) << 2;
      var dstP = (m + n * width) << 2;
      result[dstP]     = imgData[srcP];
      result[dstP + 1] = imgData[srcP + 1];
      result[dstP + 2] = imgData[srcP + 2];
      result[dstP + 3] = imgData[srcP + 3];
    }
  }
  return { data: result, width: width, height: height };
}

// ============================================================
// 8. Row Pixel Mode (行像素混淆) - Key-based
// ============================================================

function encryptRowPixel(imgData, width, height, key) {
  var xl = amess(width, key);
  var result = new Uint8ClampedArray(imgData.length);
  for (var i = 0; i < width; i++) {
    for (var j = 0; j < height; j++) {
      var m = xl[(xl[j % width] + i) % width];
      var srcP = (m + j * width) << 2;
      var dstP = (i + j * width) << 2;
      result[dstP]     = imgData[srcP];
      result[dstP + 1] = imgData[srcP + 1];
      result[dstP + 2] = imgData[srcP + 2];
      result[dstP + 3] = imgData[srcP + 3];
    }
  }
  return { data: result, width: width, height: height };
}

function decryptRowPixel(imgData, width, height, key) {
  var xl = amess(width, key);
  var result = new Uint8ClampedArray(imgData.length);
  for (var i = 0; i < width; i++) {
    for (var j = 0; j < height; j++) {
      var m = xl[(xl[j % width] + i) % width];
      var srcP = (i + j * width) << 2;
      var dstP = (m + j * width) << 2;
      result[dstP]     = imgData[srcP];
      result[dstP + 1] = imgData[srcP + 1];
      result[dstP + 2] = imgData[srcP + 2];
      result[dstP + 3] = imgData[srcP + 3];
    }
  }
  return { data: result, width: width, height: height };
}

// ============================================================
// 9. PicEncrypt Row Mode (PE1) - Logistic Map
// ============================================================

function encryptPE1(imgData, width, height, key2) {
  var arrayaddress = produceLogistic(key2, width)
    .sort(logisticSort).map(function(x) { return x[1]; });
  var result = new Uint8ClampedArray(imgData.length);
  for (var i = 0; i < width; i++) {
    var m = arrayaddress[i];
    for (var j = 0; j < height; j++) {
      var srcP = (m + j * width) << 2;
      var dstP = (i + j * width) << 2;
      result[dstP]     = imgData[srcP];
      result[dstP + 1] = imgData[srcP + 1];
      result[dstP + 2] = imgData[srcP + 2];
      result[dstP + 3] = imgData[srcP + 3];
    }
  }
  return { data: result, width: width, height: height };
}

function decryptPE1(imgData, width, height, key2) {
  var arrayaddress = produceLogistic(key2, width)
    .sort(logisticSort).map(function(x) { return x[1]; });
  var result = new Uint8ClampedArray(imgData.length);
  for (var i = 0; i < width; i++) {
    var m = arrayaddress[i];
    for (var j = 0; j < height; j++) {
      var srcP = (i + j * width) << 2;
      var dstP = (m + j * width) << 2;
      result[dstP]     = imgData[srcP];
      result[dstP + 1] = imgData[srcP + 1];
      result[dstP + 2] = imgData[srcP + 2];
      result[dstP + 3] = imgData[srcP + 3];
    }
  }
  return { data: result, width: width, height: height };
}

// ============================================================
// 10. PicEncrypt Row+Column Mode (PE2) - Logistic Map, Two Passes
// ============================================================

function encryptPE2(imgData, width, height, key2) {
  var x = key2;
  var pass1 = new Uint8ClampedArray(imgData.length);
  // Pass 1: shuffle columns per row
  for (var j = 0; j < height; j++) {
    var arr = produceLogistic(x, width);
    x = arr[width - 1][0];
    var sorted = arr.sort(logisticSort).map(function(a) { return a[1]; });
    for (var i = 0; i < width; i++) {
      var m = sorted[i];
      var srcP = (m + j * width) << 2;
      var dstP = (i + j * width) << 2;
      pass1[dstP]     = imgData[srcP];
      pass1[dstP + 1] = imgData[srcP + 1];
      pass1[dstP + 2] = imgData[srcP + 2];
      pass1[dstP + 3] = imgData[srcP + 3];
    }
  }
  // Pass 2: shuffle rows per column
  var result = new Uint8ClampedArray(imgData.length);
  x = key2;
  for (var i = 0; i < width; i++) {
    var arr = produceLogistic(x, height);
    x = arr[height - 1][0];
    var sorted = arr.sort(logisticSort).map(function(a) { return a[1]; });
    for (var j = 0; j < height; j++) {
      var n = sorted[j];
      var srcP = (i + n * width) << 2;
      var dstP = (i + j * width) << 2;
      result[dstP]     = pass1[srcP];
      result[dstP + 1] = pass1[srcP + 1];
      result[dstP + 2] = pass1[srcP + 2];
      result[dstP + 3] = pass1[srcP + 3];
    }
  }
  return { data: result, width: width, height: height };
}

function decryptPE2(imgData, width, height, key2) {
  // Reverse Pass 2: un-shuffle rows per column
  var x = key2;
  var pass1 = new Uint8ClampedArray(imgData.length);
  for (var i = 0; i < width; i++) {
    var arr = produceLogistic(x, height);
    x = arr[height - 1][0];
    var sorted = arr.sort(logisticSort).map(function(a) { return a[1]; });
    for (var j = 0; j < height; j++) {
      var n = sorted[j];
      var srcP = (i + j * width) << 2;
      var dstP = (i + n * width) << 2;
      pass1[dstP]     = imgData[srcP];
      pass1[dstP + 1] = imgData[srcP + 1];
      pass1[dstP + 2] = imgData[srcP + 2];
      pass1[dstP + 3] = imgData[srcP + 3];
    }
  }
  // Reverse Pass 1: un-shuffle columns per row
  var result = new Uint8ClampedArray(imgData.length);
  x = key2;
  for (var j = 0; j < height; j++) {
    var arr = produceLogistic(x, width);
    x = arr[width - 1][0];
    var sorted = arr.sort(logisticSort).map(function(a) { return a[1]; });
    for (var i = 0; i < width; i++) {
      var m = sorted[i];
      var srcP = (i + j * width) << 2;
      var dstP = (m + j * width) << 2;
      result[dstP]     = pass1[srcP];
      result[dstP + 1] = pass1[srcP + 1];
      result[dstP + 2] = pass1[srcP + 2];
      result[dstP + 3] = pass1[srcP + 3];
    }
  }
  return { data: result, width: width, height: height };
}

// ============================================================
// 11. Router / Message Handler
// ============================================================

self.onmessage = function (e) {
  var data = e.data;
  var imgData = new Uint8ClampedArray(data.imageData);
  var width = data.width;
  var height = data.height;
  var mode = data.mode;
  var key = data.key || "";
  var key2 = data.key2 || 0.5;
  var isEncrypt = data.isEncrypt;
  var count = data.count || 1;
  var sx = data.sx || 32;
  var sy = data.sy || 32;

  var result;
  try {
    switch (mode) {
      case "xfq":
        if (count === 1) {
          result = isEncrypt ? encryptXFQ(imgData, width, height)
                             : decryptXFQ(imgData, width, height);
        } else {
          result = isEncrypt ? encryptXFQMultiple(imgData, width, height, count)
                             : decryptXFQMultiple(imgData, width, height, count);
        }
        break;

      case "block":
        if (isEncrypt) {
          result = encryptBlock(imgData, width, height, key, sx, sy);
        } else {
          result = decryptBlock(imgData, width, height, key, sx, sy);
        }
        break;

      case "pixel":
        result = isEncrypt ? encryptPixel(imgData, width, height, key)
                           : decryptPixel(imgData, width, height, key);
        break;

      case "row":
        result = isEncrypt ? encryptRowPixel(imgData, width, height, key)
                           : decryptRowPixel(imgData, width, height, key);
        break;

      case "pe1":
        result = isEncrypt ? encryptPE1(imgData, width, height, key2)
                           : decryptPE1(imgData, width, height, key2);
        break;

      case "pe2":
        result = isEncrypt ? encryptPE2(imgData, width, height, key2)
                           : decryptPE2(imgData, width, height, key2);
        break;

      default:
        result = isEncrypt ? encryptXFQ(imgData, width, height)
                           : decryptXFQ(imgData, width, height);
    }

    self.postMessage({
      success: true,
      data: result.data.buffer,
      width: result.width,
      height: result.height,
    }, [result.data.buffer]);

  } catch (err) {
    self.postMessage({
      success: false,
      error: err.message || "Processing failed",
    });
  }
};
