"use strict";
// Bundled filters deliberately target ad delivery infrastructure, not entire
// general-purpose CDNs, search engines or social networks.
const WC_AD_DOMAINS = Object.freeze([
  "doubleclick.net","googlesyndication.com","googleadservices.com","adservice.google.com",
  "adservice.google.ru",
  "adnxs.com","adform.net","taboola.com","outbrain.com","criteo.com","criteo.net",
  "adsrvr.org","rubiconproject.com","pubmatic.com","openx.net","advertising.com",
  "media.net","bidswitch.net","smartadserver.com","adroll.com",
  "amazon-adsystem.com","adtech.de","adtechus.com",
  "ads.yahoo.com","yieldmo.com","yieldlab.net","indexexchange.com","casalemedia.com",
  "contextweb.com","33across.com","sharethrough.com","triplelift.com","lijit.com",
  "sovrn.com","spotxchange.com","spotx.tv","teads.tv","undertone.com",
  "adcolony.com","unityads.unity3d.com",
  "revcontent.com","mgid.com","trafficjunky.net","exoclick.com","propellerads.com",
  "popads.net","popcash.net","hilltopads.net","adsterra.com","adblade.com",
  "an.yandex.ru","an.yandex.com","yandexadexchange.net","adfox.ru",
  "ads.vk.com","ad.mail.ru","target.my.com","adcamp.ru","begun.ru","adriver.ru",

  "adnami.io","onetag.com","gumgum.com","adscale.de",
  "adition.com","adpushup.com","ezoicads.com","sonobi.com","districtm.io",
  "conversantmedia.com","adsafeprotected.com","moatads.com"
]);
const WC_AD_SELECTORS = Object.freeze([
  ".ad-banner",".adsbygoogle","[data-ad-slot]",".advertisement",
  ".ad-slot",".ad-container",".ad-wrapper",".ad-placeholder",".ad-unit",
  ".advertisement-container",".advertisement-wrapper",".sponsored-ad",
  "#ad-banner","#ad_banner","#ad-container","#ad_container",
  "[data-ad-unit]","[data-adfox-id]","[id^='google_ads_iframe_']",
  "[id^='div-gpt-ad-']","[id^='yandex_rtb_']","[id^='adfox_']",
  ".yandex-rtb",".adfox-banner","[id^='taboola-']",".OUTBRAIN",
  "[data-ad-client][data-ad-slot]"
]);
// Narrow paths on shared hosts, rather than blocking the whole CDN.
const WC_AD_URL_FILTERS = Object.freeze([
  "||yastatic.net/s3/adv/","||yastatic.net/pcode/",
  "||www.googletagservices.com/tag/js/gpt.js",
  "||securepubads.g.doubleclick.net/gampad/"
]);
function wcAdHost(host, extra = []) {
  const name = String(host || "").toLowerCase().replace(/\.$/,"");
  return [...WC_AD_DOMAINS,...extra].some(d => name === d || name.endsWith("." + d));
}
