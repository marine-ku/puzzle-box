// ぐんぐんおさかな：場所・魚・自分の魚・海のようす・あわ の一覧
(function (root) {
  'use strict';
  // 場所。大きさが5倍になるごとに、次の場所へ移る（最後の「星の海」は、どこまでも続く）
  const PLACES = [
    { n: 'いその水たまり', sky: ['#a9ecf2', '#4fb9cf', '#2b86a8'], p: 'weed' },
    { n: 'さんごの海', sky: ['#8fe3ff', '#2fa5e0', '#1c6cb5'], p: 'coral' },
    { n: 'ひろい海', sky: ['#6cc6f5', '#2377c9', '#154a93'], p: 'rock' },
    { n: 'ふかい海', sky: ['#2f5fa8', '#1b3674', '#0e1d47'], p: 'deep' },
    { n: 'こおりの海', sky: ['#d9f6ff', '#7cc7e8', '#3c86b8'], p: 'ice' },
    { n: 'でんせつの海', sky: ['#7fd6c2', '#2b8a8f', '#1d4a66'], p: 'ruin' },
    { n: '雲の海', sky: ['#bfe3ff', '#ffd9e4', '#f7b6c9'], p: 'cloud' },
    { n: '星の海', sky: ['#1b1546', '#3a2470', '#5a2f86'], p: 'star' }
  ];
  // 魚。k=場所、s=大きさ（その場所の基準の何倍か。同じ魚は、いつも同じ大きさ）、v=泳ぐ速さ、a=絵の種類と色
  // どれも、横にまっすぐ泳ぐだけ。食べられるかどうかは、自分より小さいかだけで決まる
  const F = {
    mijinko: { n: 'ミジンコ', k: 0, s: 0.45, v: 0.7, a: ['mite', { c: '#ffd9a0', d: '#a8662c' }] },
    ebi: { n: 'ちびエビ', k: 0, s: 0.65, v: 1, a: ['shrimp', { c: '#ff9a7a', b: '#ffd2bd', d: '#a13f2c' }] },
    medaka: { n: 'メダカ', k: 0, s: 0.88, v: 1.1, a: ['fish', { c: '#a9c46a', b: '#f6f8d2', f: '#86a84e', d: '#46591f', h: 0.34, tail: 'fan' }] },
    otama: { n: 'オタマジャクシ', k: 0, s: 1.6, v: 0.9, a: ['tad', { c: '#5b5670', b: '#8d87a8', d: '#2c2840' }] },
    haze: { n: 'ハゼ', k: 0, s: 2.7, v: 0.9, a: ['fish', { c: '#c9a878', b: '#f2e4c6', f: '#a9835a', d: '#5f4428', h: 0.3, pat: 'spot', pc: '#97734a', tail: 'round' }] },
    zarigani: { n: 'ザリガニ', k: 0, s: 4.6, v: 0.75, a: ['craw', { c: '#e8483c', b: '#ff8d6e', d: '#7d1a1c' }] },
    kasago: { n: 'カサゴ', k: 0, s: 7, v: 0.85, a: ['fish', { c: '#d4573f', b: '#ffd0b5', f: '#b23a30', d: '#661a18', h: 0.5, pat: 'spot', pc: '#a23328', spike: 1, tail: 'round', jaw: 1 }] },

    kumano: { n: 'クマノミ', k: 1, s: 0.45, v: 1, a: ['fish', { c: '#ff7f2a', b: '#ffb066', f: '#ff9c42', d: '#7e3107', h: 0.46, pat: 'band', pc: '#ffffff', tail: 'round' }] },
    tatsu: { n: 'タツノオトシゴ', k: 1, s: 0.65, v: 0.6, a: ['seahorse', { c: '#ffd24a', b: '#fff0b0', d: '#9a6a08' }] },
    cho: { n: 'チョウチョウウオ', k: 1, s: 0.88, v: 0.9, a: ['fish', { c: '#ffe14d', b: '#fff8cf', f: '#ffc107', d: '#8a6400', h: 0.74, pat: 'band', pc: '#3a3a4a', tail: 'fan' }] },
    hari: { n: 'ハリセンボン', k: 1, s: 1.6, v: 0.7, puff: 1, a: ['puff', { c: '#e9c987', b: '#fffaf0', d: '#7a5a22', pc: '#a57c3c' }] },
    kurage: { n: 'クラゲ', k: 1, s: 2.7, v: 0.5, a: ['jelly', { c: '#c9a5ff', b: '#eadcff', d: '#6d46ad' }] },
    ika: { n: 'アオリイカ', k: 1, s: 4.6, v: 1.15, a: ['squid', { c: '#ffb9c6', b: '#ffe6ea', d: '#a34a62' }] },
    hata: { n: 'ハタ', k: 1, s: 7, v: 0.8, a: ['fish', { c: '#3f8f6d', b: '#d8f0d0', f: '#2f6f58', d: '#143d30', h: 0.5, pat: 'spot', pc: '#2a6a50', tail: 'round', jaw: 1 }] },

    iwashi: { n: 'イワシ', k: 2, s: 0.45, v: 1.2, a: ['fish', { c: '#6fa3c9', b: '#eef8ff', f: '#4f86b0', d: '#23465f', h: 0.27, pat: 'dots', pc: '#2c587a', tail: 'fork' }] },
    tobi: { n: 'トビウオ', k: 2, s: 0.65, v: 1.7, a: ['fish', { c: '#3d7fe0', b: '#e4f3ff', f: '#8fc7ff', d: '#173c7a', h: 0.28, wing: 1, tail: 'fork' }] },
    tai: { n: 'タイ', k: 2, s: 0.88, v: 0.9, a: ['fish', { c: '#ff7f86', b: '#ffe3df', f: '#f2525f', d: '#8d2333', h: 0.54, pat: 'dots', pc: '#7fd2ff', tail: 'fork' }] },
    katsuo: { n: 'カツオ', k: 2, s: 1.6, v: 1.6, a: ['fish', { c: '#3a4f8f', b: '#e8eefc', f: '#2a3a70', d: '#131d42', h: 0.38, pat: 'line', pc: '#24356b', tail: 'moon' }] },
    kame: { n: 'ウミガメ', k: 2, s: 2.7, v: 0.55, a: ['turtle', { c: '#6fb45c', b: '#e0d08a', d: '#2c5a2a', pc: '#4a8a40' }] },
    ei: { n: 'マンタ', k: 2, s: 4.6, v: 0.75, a: ['ray', { c: '#4d5f88', b: '#eef2fb', d: '#1f2a48' }] },
    same: { n: 'サメ', k: 2, s: 7, v: 1, a: ['shark', { c: '#7f93a8', b: '#f3f8fc', d: '#33424f' }] },

    hotaru: { n: 'ホタルイカ', k: 3, s: 0.45, v: 0.9, a: ['squid', { c: '#7a6cf0', b: '#8ff5ff', d: '#2c2480', glow: '#7df6ff' }] },
    mendako: { n: 'メンダコ', k: 3, s: 0.78, v: 0.6, a: ['octo', { c: '#ff9466', b: '#ffc7a8', d: '#97401f', ear: 1 }] },
    mekajiki: { n: 'メカジキ', k: 3, s: 1.4, v: 1.9, a: ['fish', { c: '#4676b8', b: '#e6f1ff', f: '#2f5a9a', d: '#152f58', h: 0.3, bill: 1, sail: 1, tail: 'moon' }] },
    ankou: { n: 'チョウチンアンコウ', k: 3, s: 2.6, v: 0.6, a: ['fish', { c: '#6b4a63', b: '#a98a9c', f: '#543a50', d: '#2a1526', h: 0.66, lure: 1, jaw: 1, tail: 'round' }] },
    ryugu: { n: 'リュウグウノツカイ', k: 3, s: 4.6, v: 0.8, a: ['eel', { c: '#d5e2ef', b: '#ffffff', f: '#ff5a6a', d: '#5a7088' }] },
    daiou: { n: 'ダイオウイカ', k: 3, s: 7, v: 0.9, a: ['squid', { c: '#d9484c', b: '#ff9c8e', d: '#661418' }] },

    pengin: { n: 'ペンギン', k: 4, s: 0.45, v: 1.4, a: ['penguin', { c: '#34415f', b: '#ffffff', d: '#141c30' }] },
    azarashi: { n: 'アザラシ', k: 4, s: 0.78, v: 0.8, a: ['seal', { c: '#c5d0da', b: '#f4f8fb', d: '#54626f', pc: '#93a2b0' }] },
    iruka: { n: 'イルカ', k: 4, s: 1.4, v: 1.4, a: ['whale', { c: '#5f9fd6', b: '#eef8ff', d: '#1f4a74', h: 0.32, beak: 1 }] },
    sensui: { n: 'せんすいかん', k: 4, s: 2.6, v: 0.7, a: ['sub', { c: '#ffd23f', b: '#fff0b0', d: '#8a5c00', pc: '#e8574a' }] },
    shachi: { n: 'シャチ', k: 4, s: 4.6, v: 1.2, a: ['whale', { c: '#2c3142', b: '#ffffff', d: '#0b0d16', h: 0.4, orca: 1 }] },
    kujira: { n: 'シロナガスクジラ', k: 4, s: 7, v: 0.55, a: ['whale', { c: '#4f78a8', b: '#dbe9f5', d: '#1c3552', h: 0.42, groove: 1 }] },

    takara: { n: 'たからの貝', k: 5, s: 0.45, v: 0.7, a: ['shell', { c: '#ffb3cf', b: '#fff2f7', d: '#a0456c' }] },
    ryunoko: { n: 'りゅうの子', k: 5, s: 0.8, v: 1.1, a: ['dragon', { c: '#7ed97a', b: '#f4f7b8', f: '#ffa940', d: '#25662c' }] },
    yurei: { n: 'ゆうれい船', k: 5, s: 1.7, v: 0.7, a: ['ship', { c: '#8a6a9e', b: '#d9f5e4', d: '#3a2550' }] },
    shimagame: { n: 'しまガメ', k: 5, s: 3.2, v: 0.45, a: ['turtle', { c: '#8fae6a', b: '#cdb77c', d: '#3b4d23', pc: '#6d8c4c', isle: 1 }] },
    kraken: { n: 'クラーケン', k: 5, s: 6.2, v: 0.75, a: ['octo', { c: '#a8446e', b: '#ff9fbe', d: '#4c1230' }] },

    niji: { n: 'にじうお', k: 6, s: 0.45, v: 1.1, a: ['fish', { c: '#8fd8ff', b: '#fff6c9', f: '#ff9ed2', d: '#5a5aa8', h: 0.46, pat: 'band', pc: '#ff9ed2', tail: 'fan' }] },
    kikyu: { n: 'ききゅう', k: 6, s: 0.78, v: 0.6, a: ['balloon', { c: '#ff7d6e', b: '#fff3d0', d: '#94302a' }] },
    kumo: { n: 'くもクラゲ', k: 6, s: 1.4, v: 0.5, a: ['jelly', { c: '#ffffff', b: '#e4f2ff', d: '#7f9cc4' }] },
    hikousen: { n: 'ひこうせん', k: 6, s: 2.6, v: 0.8, a: ['blimp', { c: '#8fcf9a', b: '#fff7d6', d: '#2c6a40', pc: '#ffd23f' }] },
    kaminari: { n: 'かみなりエイ', k: 6, s: 4.6, v: 1.1, a: ['ray', { c: '#ffd23f', b: '#fff7cf', d: '#8a5a00' }] },
    ryu: { n: 'そらの竜', k: 6, s: 7, v: 0.9, a: ['dragon', { c: '#3fae9c', b: '#fff0b8', f: '#ff6f61', d: '#0f4f48' }] },

    hoshi: { n: 'こぼれ星', k: 7, s: 0.45, v: 1.2, a: ['star', { c: '#ffe04a', b: '#fff8c4', d: '#a87400' }] },
    ufo: { n: 'ユーフォー', k: 7, s: 0.8, v: 1.3, a: ['ufo', { c: '#b8c4d8', b: '#9ff5d0', d: '#3f4a66', pc: '#ff8fb8' }] },
    suisei: { n: 'すいせいウオ', k: 7, s: 1.7, v: 2, a: ['fish', { c: '#7ce8ff', b: '#ffffff', f: '#4aa8ff', d: '#1f4f9a', h: 0.4, comet: 1, tail: 'fork' }] },
    wakusei: { n: 'わっかの星', k: 7, s: 3.2, v: 0.5, a: ['planet', { c: '#ffb36a', b: '#ffe0b8', d: '#8a4a1a', pc: '#e88a45' }] },
    uchu: { n: 'うちゅうクジラ', k: 7, s: 6.2, v: 0.65, a: ['whale', { c: '#5b3fa8', b: '#c9b8ff', d: '#20124f', h: 0.44, stars: 1 }] }
  };
  // 自分の魚。at=ためた真珠の数
  const ME = {
    medaka: { n: 'メダカ', at: 0, d: 'くせがなくて、動かしやすい魚です。', a: ['fish', { c: '#ff9d2e', b: '#fff0c9', f: '#ff7a2e', d: '#8f420c', h: 0.42, tail: 'fan' }] },
    kumano: { n: 'クマノミ', at: 3, d: 'はじめから、バリアを1つ持っています。', shield: 1, a: F.kumano.a },
    tobi: { n: 'トビウオ', at: 7, d: 'とても速く動けます。口は少し小さめです。', speed: 1.35, mouth: 0.9, a: F.tobi.a },
    ei: { n: 'マンタ', at: 12, d: '口が大きくて、はなれた魚も食べられます。動きはゆっくりです。', speed: 0.8, mouth: 1.5, a: F.ei.a },
    kame: { n: 'ウミガメ', at: 18, d: 'こうらがかたくて、ぶつかっても少ししか小さくなりません。', hurt: 0.4, speed: 0.88, a: F.kame.a },
    iwashi: { n: 'イワシ', at: 25, d: '続けて食べたときの伸びが、2倍になります。', chain: 2, grow: 0.95, a: F.iwashi.a },
    tako: { n: 'タコ', at: 33, d: 'ぶつかると、すみをはいて、まわりの魚をしばらくゆっくりにします。', ink: 1, a: ['octo', { c: '#f2604c', b: '#ffb09c', d: '#7e1c18' }] },
    ankou: { n: 'チョウチンアンコウ', at: 42, d: 'あわが、よく出てきます。', bubble: 1.7, a: F.ankou.a },
    pengin: { n: 'ペンギン', at: 52, d: 'きんの魚が、よく出てきます。', gold: 2.2, speed: 1.1, a: F.pengin.a },
    same: { n: 'サメ', at: 64, d: '自分より少し大きい魚まで食べられます。とても小さい魚では、育ちにくくなります。', bite: 1.18, picky: 1, a: F.same.a },
    fugu: { n: 'ハリセンボン', at: 78, d: '10秒ごとに、ぶつかっても平気なバリアがもどります。', reshield: 10, speed: 0.9, a: F.hari.a },
    kujira: { n: 'クジラ', at: 95, d: '近くの小さい魚を、いつも吸いこみます。動きはゆっくりです。', suck: 80, speed: 0.72, a: F.kujira.a }
  };
  // 海のようす。1回ごとに3つの中からえらぶ
  const SEAS = {
    calm: { n: 'おだやかな海', d: 'いつもの海です。' },
    rich: { n: 'にぎやかな海', d: '魚の数が多い海です。1ぴきでの伸びは、少しひかえめです。', many: 1.5, grow: 0.7 },
    fast: { n: '急ぎの海', d: 'どの魚も速く泳ぎます。そのぶん、よく育ちます。', v: 1.4, grow: 1.32 },
    giant: { n: 'きょだいな海', d: '大きい魚がたくさん通ります。そのぶん、よく育ちます。', big: 0.45, grow: 1.4 },
    oneway: { n: 'ながれる海', d: 'どの魚も、右から左へ流れます。', way: 1, v: 1.15 },
    night: { n: 'よるの海', d: '自分のまわりだけが明るい海です。そのぶん、よく育ちます。', dark: 1, grow: 1.18 },
    bubble: { n: 'あわあわの海', d: 'あわがたくさん出ます。', bubble: 2.4, grow: 0.92 },
    gold: { n: 'きんいろの海', d: 'きんの魚がよく通ります。時間は少し短めです。', gold: 3, time: -10 }
  };
  // あわ。さわると、しばらく力が使える（s=秒）
  const BUB = {
    clock: { n: 'じかん+5秒', w: 1.1 },
    star: { n: '大きい魚も食べられます', s: 6, w: 0.8, l: 'ガブガブ' },
    suck: { n: '小さい魚を吸いこみます', s: 8, w: 1, l: 'すいこみ' },
    slow: { n: 'まわりがゆっくりになります', s: 7, w: 1, l: 'ゆっくり' },
    twice: { n: '育ち方が2倍になります', s: 8, w: 1, l: '2ばい' },
    shield: { n: 'バリアが1つ付きました', w: 1 }
  };
  root.SeaData = { PLACES, F, ME, SEAS, BUB };
  if (typeof module !== 'undefined') module.exports = root.SeaData;
})(typeof window === 'undefined' ? globalThis : window);
