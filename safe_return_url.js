/* Saugi return= nuoroda sėkmės ekranui.
   Leidžiami tik https://nt.bures.lt, https://surfis.github.io,
   ir http(s)://localhost bei http(s)://127.0.0.1 (bet kuris prievadas).
   Kitais atvejais grąžina null — nuoroda nerodoma (nėra atviro nukreipimo). */
'use strict';

function safeReturnUrl(raw) {
  if (raw == null) return null;
  if (typeof raw !== 'string') return null;
  var trimmed = raw.trim();
  if (!trimmed) return null;
  var url;
  try { url = new URL(trimmed); } catch (e) { return null; }
  if (url.username || url.password) return null;
  var host = url.hostname.toLowerCase();
  var proto = url.protocol.toLowerCase();
  var port = url.port;
  var httpsHosts = { 'nt.bures.lt': true, 'surfis.github.io': true };
  var localHosts = { 'localhost': true, '127.0.0.1': true };
  if (httpsHosts[host]) {
    if (proto !== 'https:') return null;
    if (port && port !== '443') return null;
  } else if (localHosts[host]) {
    if (proto !== 'http:' && proto !== 'https:') return null;
  } else {
    return null;
  }
  if (url.hash && /^#javascript:/i.test(url.hash)) return null;
  return url.href;
}

var BROKER_DEFAULT_URL = 'https://nt.bures.lt/';
/* Mygtuko „Susipažinkite su savo NT brokeriu“ adresas: return=, jei praeina baltąjį sąrašą, kitaip numatytasis. */
function brokerUrl(raw) { return safeReturnUrl(raw) || BROKER_DEFAULT_URL; }

var root = (typeof window !== 'undefined') ? window : (typeof globalThis !== 'undefined' ? globalThis : this);
root.safeReturnUrl = safeReturnUrl;
root.brokerUrl = brokerUrl;
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { safeReturnUrl: safeReturnUrl, brokerUrl: brokerUrl, BROKER_DEFAULT_URL: BROKER_DEFAULT_URL };
}
