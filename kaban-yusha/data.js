// かばんの勇者：品物・合体・おまもり・主人公・土地・敵の一覧
// 効きめの書き方（ops）: [種類, 量]。dmg=ダメージ crack=よろいをこわす heal=回復 block=よろい poison=どく burn=もえる cold=こおり
//   thorns=とげ power=ちから regen=いやし mana=まりょく sta=げんき stop=相手の品を止める（秒）
// 品物: s=形（X がマス）, cd=何秒ごとに fx, st=使うげんき, mp=使うまりょく, start=はじめに1回, half=体力が半分になったら1回
//   on=[きっかけ, ops], aura=まわりを強くする, per=まわりの物で自分が強くなる, crit=会心の割合
//   aura/per: { at: near|row|col|up|bag, tag, m: { dmg, amt, spd, mul, sta, crit, add } }
(function (root) {
  'use strict';
  const TAGS = { weapon: '武器', armor: '防具', food: '食べ物', magic: '魔法', potion: '薬', gem: '石', tool: '道具', pet: '生き物', bow: '弓' };
  const near = (tag, m) => ({ at: 'near', tag, m });
  const I = {
    // 武器
    wsword: { n: '木の剣', t: ['weapon'], r: 1, s: ['X', 'X'], cd: 1.8, st: 1.4, fx: [['dmg', 6]] },
    dagger: { n: '小さなナイフ', t: ['weapon'], r: 1, s: ['X'], cd: 1.1, st: 0.6, fx: [['dmg', 2]] },
    club: { n: 'こんぼう', t: ['weapon'], r: 1, s: ['X', 'X'], cd: 3, st: 2.4, fx: [['dmg', 11]] },
    bow: { n: '木の弓', t: ['weapon', 'bow'], r: 1, s: ['XX'], cd: 1.6, st: 0.9, fx: [['dmg', 4]] },
    sword: { n: '鉄の剣', t: ['weapon'], r: 2, s: ['X', 'X', 'X'], cd: 1.7, st: 1.5, fx: [['dmg', 12]] },
    spear: { n: '長いやり', t: ['weapon'], r: 2, s: ['X', 'X', 'X'], cd: 2, st: 1.4, fx: [['dmg', 7]], per: near('empty', { dmg: 2 }) },
    axe: { n: '木こりのおの', t: ['weapon'], r: 2, s: ['XX', 'X.'], cd: 2.6, st: 2.1, fx: [['crack', 8], ['dmg', 15]] },
    whip: { n: 'いばらのムチ', t: ['weapon'], r: 2, s: ['X.', 'XX'], cd: 1.7, st: 1.1, fx: [['dmg', 4], ['poison', 1]] },
    boom: { n: 'ブーメラン', t: ['weapon'], r: 2, s: ['XX', 'X.'], cd: 2, st: 1.2, fx: [['dmg', 5], ['dmg', 5]] },
    pan: { n: 'フライパン', t: ['weapon', 'tool'], r: 1, s: ['XX'], cd: 2, st: 1.3, fx: [['dmg', 5]], per: near('food', { dmg: 2 }) },
    kasa: { n: 'じょうぶなかさ', t: ['weapon', 'armor'], r: 2, s: ['X', 'X', 'X'], cd: 2.3, st: 1.3, fx: [['dmg', 7], ['block', 5]] },
    rapier: { n: 'レイピア', t: ['weapon'], r: 3, s: ['X', 'X', 'X'], cd: 0.9, st: 0.9, fx: [['dmg', 8]], crit: 0.25 },
    hammer: { n: '大ハンマー', t: ['weapon'], r: 3, s: ['XXX', '.X.', '.X.'], cd: 4, st: 3.6, fx: [['dmg', 48], ['stop', 1.5]] },
    fbow: { n: '火の弓', t: ['weapon', 'bow'], r: 3, s: ['XX'], cd: 1.5, st: 0.9, fx: [['dmg', 7], ['burn', 2]], mix: ['bow', 'fire'] },
    fsword: { n: 'ほのおの剣', t: ['weapon'], r: 3, s: ['X', 'X', 'X'], cd: 1.7, st: 1.5, fx: [['dmg', 16], ['burn', 3]], mix: ['sword', 'fire'] },
    isword: { n: 'こおりの剣', t: ['weapon'], r: 3, s: ['X', 'X', 'X'], cd: 1.7, st: 1.5, fx: [['dmg', 16], ['cold', 2]], mix: ['sword', 'ice'] },
    vdagger: { n: 'どくのナイフ', t: ['weapon'], r: 2, s: ['X'], cd: 1.1, st: 0.6, fx: [['dmg', 3], ['poison', 1]], mix: ['dagger', 'greenp'] },
    ssword: { n: '流れ星の剣', t: ['weapon', 'magic'], r: 4, s: ['X', 'X', 'X'], cd: 1.5, st: 1.2, fx: [['dmg', 26]], crit: 0.3, on: ['magic', [['power', 1]]], mix: ['sword', 'star'] },
    tham: { n: 'かみなりハンマー', t: ['weapon', 'magic'], r: 4, s: ['XXX', '.X.', '.X.'], cd: 3.2, st: 3, fx: [['dmg', 75], ['stop', 2.5]], mix: ['hammer', 'thunder'] },
    // 防具
    wshield: { n: '木の盾', t: ['armor'], r: 1, s: ['X', 'X'], cd: 2.8, fx: [['block', 6]] },
    cap: { n: '革のぼうし', t: ['armor'], r: 1, s: ['XX'], start: [['block', 14]] },
    shield: { n: '鉄の盾', t: ['armor'], r: 2, s: ['XX', 'XX'], cd: 2.4, fx: [['block', 12]] },
    glove: { n: '力の手ぶくろ', t: ['armor'], r: 2, s: ['XX'], aura: near('weapon', { spd: 0.2 }) },
    boots: { n: 'はやがけ長ぐつ', t: ['armor'], r: 2, s: ['X.', 'XX'], start: [['block', 10]], aura: near('weapon', { sta: 0.35 }) },
    cloak: { n: '旅のマント', t: ['armor'], r: 2, s: ['XX', 'X.'], start: [['block', 12], ['regen', 1]] },
    spike: { n: 'とげの盾', t: ['armor'], r: 3, s: ['XX', 'XX'], start: [['thorns', 4]], cd: 2.6, fx: [['block', 13]], mix: ['wshield', 'hedge'] },
    mail: { n: '鉄のよろい', t: ['armor'], r: 3, s: ['XX', 'XX', 'XX'], start: [['block', 60]], aura: near('armor', { mul: 0.25 }) },
    mirror: { n: 'かがみの盾', t: ['armor', 'magic'], r: 3, s: ['XX', 'XX'], cd: 3, fx: [['block', 14], ['mana', 1]], on: ['hit', [['dmg', 4]]] },
    crys: { n: 'けっしょうの盾', t: ['armor', 'gem'], r: 4, s: ['XX', 'XX'], cd: 2.2, fx: [['block', 26], ['thorns', 1]], mix: ['shield', 'dia'] },
    // 食べ物
    onigiri: { n: 'おにぎり', t: ['food'], r: 1, s: ['X'], cd: 4, fx: [['sta', 2], ['heal', 2]] },
    apple: { n: 'りんご', t: ['food'], r: 1, s: ['X'], cd: 3, fx: [['heal', 4]] },
    bread: { n: 'フランスパン', t: ['food'], r: 1, s: ['XXX'], cd: 4, fx: [['sta', 3], ['heal', 5]] },
    cheese: { n: 'チーズ', t: ['food'], r: 1, s: ['XX'], cd: 5, fx: [['heal', 4]], aura: near('food', { spd: 0.2 }) },
    mush: { n: 'あやしいきのこ', t: ['food'], r: 1, s: ['X'], cd: 3.4, fx: [['poison', 1]] },
    meat: { n: '骨つき肉', t: ['food'], r: 2, s: ['XX'], cd: 5, fx: [['sta', 3], ['power', 1]] },
    honey: { n: 'はちみつ', t: ['food'], r: 2, s: ['X', 'X'], cd: 5, fx: [['regen', 1]] },
    chili: { n: 'とうがらし', t: ['food'], r: 2, s: ['X'], cd: 3, fx: [['burn', 3]] },
    icec: { n: 'アイスクリーム', t: ['food'], r: 2, s: ['X', 'X'], cd: 4, fx: [['heal', 6], ['cold', 2]] },
    sand: { n: 'サンドイッチ', t: ['food'], r: 2, s: ['XX'], cd: 3.5, fx: [['sta', 3], ['heal', 9]], aura: near('food', { spd: 0.25 }), mix: ['bread', 'cheese'] },
    candy: { n: 'りんごあめ', t: ['food'], r: 3, s: ['X', 'X'], cd: 4, fx: [['heal', 10], ['regen', 1]], mix: ['apple', 'honey'] },
    pot: { n: 'ぐつぐつなべ', t: ['food', 'tool'], r: 3, s: ['XX', 'XX'], cd: 4, fx: [['sta', 2], ['heal', 8]], per: near('food', { amt: 3 }) },
    cake: { n: 'お祝いケーキ', t: ['food'], r: 3, s: ['XX', 'XX'], cd: 5, fx: [['heal', 16], ['sta', 3], ['power', 2]] },
    fmeat: { n: '火をふく肉', t: ['food'], r: 3, s: ['XX'], cd: 4, fx: [['burn', 6], ['power', 2], ['sta', 2]], mix: ['meat', 'chili'] },
    // 魔法
    mstone: { n: 'まりょく石', t: ['gem', 'magic'], r: 1, s: ['X'], cd: 2.4, fx: [['mana', 1]] },
    staff: { n: '木のつえ', t: ['magic'], r: 1, s: ['X', 'X'], cd: 2.6, mp: 1, fx: [['dmg', 9]] },
    fstaff: { n: 'ほのおのつえ', t: ['magic'], r: 2, s: ['X', 'X', 'X'], cd: 2.8, mp: 2, fx: [['dmg', 12], ['burn', 5]], mix: ['staff', 'fire'] },
    istaff: { n: 'こおりのつえ', t: ['magic'], r: 2, s: ['X', 'X', 'X'], cd: 2.8, mp: 2, fx: [['dmg', 14], ['cold', 4]], mix: ['staff', 'ice'] },
    book: { n: 'まほうの本', t: ['magic'], r: 2, s: ['XX', 'XX'], start: [['mana', 4]], aura: near('magic', { spd: 0.3 }) },
    hat: { n: 'まほうのぼうし', t: ['magic', 'armor'], r: 2, s: ['.X.', 'XXX'], cd: 3, fx: [['mana', 2]], aura: near('magic', { dmg: 4 }) },
    broom: { n: 'そらとぶほうき', t: ['magic', 'tool'], r: 2, s: ['XXXX'], aura: { at: 'row', tag: 'magic', m: { spd: 0.35 } }, start: [['mana', 2]] },
    bell: { n: 'まほうのすず', t: ['magic'], r: 2, s: ['X'], on: ['magic', [['heal', 3]]] },
    orb: { n: '水晶玉', t: ['magic', 'gem'], r: 3, s: ['XX', 'XX'], cd: 2.4, fx: [['mana', 3]], aura: near('magic', { dmg: 9 }) },
    thunder: { n: 'かみなりの書', t: ['magic'], r: 3, s: ['XX', 'XX'], cd: 3.6, mp: 5, fx: [['dmg', 52], ['stop', 1]] },
    bigbang: { n: 'ほしぞらの書', t: ['magic'], r: 4, s: ['XX', 'XX'], cd: 3.2, mp: 5, fx: [['dmg', 60], ['burn', 8], ['cold', 4]], mix: ['book', 'star'] },
    // 薬
    redp: { n: '赤い薬', t: ['potion'], r: 1, s: ['X'], half: [['heal', 16]] },
    greenp: { n: 'どくの薬', t: ['potion'], r: 1, s: ['X'], start: [['poison', 2]] },
    bluep: { n: '青い薬', t: ['potion'], r: 1, s: ['X'], start: [['mana', 4]] },
    bomb: { n: 'ばくだん', t: ['potion', 'tool'], r: 1, s: ['X'], start: [['dmg', 14]] },
    powp: { n: 'ちからの薬', t: ['potion'], r: 2, s: ['X', 'X'], start: [['power', 3]] },
    coldp: { n: 'こおりの薬', t: ['potion'], r: 2, s: ['X'], start: [['cold', 7]] },
    goldp: { n: '金の薬', t: ['potion'], r: 3, s: ['X', 'X'], half: [['heal', 45], ['block', 30]] },
    flask: { n: '実験フラスコ', t: ['tool', 'potion'], r: 3, s: ['XX', 'X.'], cd: 4, fx: [['poison', 2]], aura: near('potion', { mul: 0.6 }) },
    vpot: { n: 'どくの大つぼ', t: ['potion'], r: 3, s: ['XX', 'XX'], cd: 2.8, fx: [['poison', 3]], mix: ['greenp', 'mush'] },
    bbomb: { n: '大ばくだん', t: ['potion', 'tool'], r: 3, s: ['XX', 'XX'], start: [['dmg', 60], ['burn', 8]], mix: ['bomb', 'chili'] },
    // 石
    fire: { n: 'ほのお石', t: ['gem'], r: 1, s: ['X'], aura: near('weapon', { add: ['burn', 1] }) },
    ice: { n: 'こおり石', t: ['gem'], r: 1, s: ['X'], aura: near('weapon', { add: ['cold', 1] }) },
    whet: { n: 'といし', t: ['gem', 'tool'], r: 1, s: ['XX'], aura: near('weapon', { dmg: 2 }) },
    ruby: { n: 'ルビー', t: ['gem'], r: 3, s: ['X'], aura: near('weapon', { add: ['heal', 3], dmg: 3 }) },
    emer: { n: 'エメラルド', t: ['gem'], r: 3, s: ['X'], aura: near('weapon', { add: ['poison', 1], dmg: 2 }) },
    dia: { n: 'ダイヤ', t: ['gem'], r: 3, s: ['X'], aura: near('armor', { mul: 0.5 }) },
    star: { n: 'ほしのかけら', t: ['gem', 'magic'], r: 4, s: ['X'], aura: near('any', { spd: 0.3 }) },
    // 道具
    clover: { n: 'よつば', t: ['tool'], r: 1, s: ['X'], aura: near('weapon', { crit: 0.12 }) },
    bank: { n: 'ちょきん箱', t: ['tool'], r: 1, s: ['XX'], coin: 2 },
    quiver: { n: '矢づつ', t: ['tool'], r: 2, s: ['X', 'X'], aura: near('bow', { dmg: 5, spd: 0.3 }) },
    lamp: { n: 'ランタン', t: ['tool'], r: 2, s: ['X', 'X'], cd: 2.4, fx: [['burn', 2]] },
    magnet: { n: 'じしゃく', t: ['tool', 'gem'], r: 2, s: ['XX'], aura: { at: 'row', tag: 'weapon', m: { dmg: 3 } } },
    flute: { n: 'けものの笛', t: ['tool'], r: 2, s: ['XXX'], cd: 5, fx: [['power', 1]], aura: near('pet', { spd: 0.4 }) },
    watch: { n: '金の時計', t: ['tool'], r: 3, s: ['XX'], aura: near('any', { spd: 0.18 }) },
    // 生き物
    chick: { n: 'ひよこ', t: ['pet'], r: 1, s: ['X'], cd: 1.8, fx: [['dmg', 2]] },
    bee: { n: 'みつばち', t: ['pet'], r: 2, s: ['X'], cd: 2.4, fx: [['dmg', 2], ['poison', 1]], per: near('food', { dmg: 2 }) },
    hedge: { n: 'はりねずみの子', t: ['pet'], r: 2, s: ['XX'], start: [['thorns', 3]], on: ['hit', [['dmg', 1]]] },
    snail: { n: 'かたつむり', t: ['pet', 'armor'], r: 2, s: ['X.', 'XX'], cd: 3.2, fx: [['block', 9], ['cold', 1]] },
    risu: { n: '食いしんぼうりす', t: ['pet'], r: 2, s: ['X', 'X'], cd: 3, fx: [['dmg', 6]], on: ['food', [['dmg', 5]]] },
    owl: { n: 'ものしりふくろう', t: ['pet', 'magic'], r: 3, s: ['X', 'X'], cd: 2.4, fx: [['dmg', 10], ['mana', 1]] },
    egg: { n: 'なぞのたまご', t: ['pet'], r: 2, s: ['X', 'X'], hatch: 3, to: 'dragon' },
    dragon: { n: '子りゅう', t: ['pet'], r: 4, s: ['XX', 'XX'], cd: 2.2, fx: [['dmg', 20], ['burn', 4]], per: near('gem', { dmg: 5 }), only: 1 }
  };
  // おまもり
  const C = {
    zeni: ['ぜにぶくろ', '戦いに勝つたびに、コインを2まい多くもらえます'],
    sora: ['からっぽの心', '空いているマス1つにつき、最大体力が4ふえます'],
    solo: ['一刀流', '武器が1つだけのとき、その武器の効きめが2.2ばいになります'],
    gourmet: ['食いしんぼう', '食べ物の効きめが、それぞれ2ふえます'],
    flame: ['火の守り', '相手にあたえる「もえる」が、1ずつふえます'],
    venom: ['どくの守り', '相手にあたえる「どく」が、3回に1回、2ばいになります'],
    frost: ['雪の守り', '「こおり」の相手への攻撃が、25%強くなります'],
    reroll: ['もう一声', 'お店の引き直しが、1日2回まで無料になります'],
    sale: ['商売じょうず', '品物を、買ったときと同じ値段で売れます'],
    thorn: ['いばらの守り', '戦いのはじめに「とげ」が4つきます'],
    guard: ['石がきの守り', '戦いのはじめに「よろい」が25つきます'],
    zoo: ['けものの友', '生き物の攻撃が5ふえ、10%速くなります'],
    moon: ['月のしずく', '戦いのはじめに「まりょく」が5つき、まりょくを使うたびに1回復します'],
    vamp: ['吸いとる指輪', '武器が当たるたびに、体力が2回復します'],
    small: ['小さな力持ち', '1マスの品が、25%速くなります'],
    big: ['大物の風格', '4マス以上の品の効きめが、30%ふえます'],
    edge: ['すみっこ好き', 'かばんのはし（いちばん外の列）にふれている品が、15%速くなります'],
    second: ['あきらめない心', '1回の戦いで1度だけ、体力が0になっても30%で立ち上がります'],
    breath: ['ふかい呼吸', '「げんき」の回復が、50%速くなります'],
    lucky: ['会心のかけら', 'すべての攻撃に、会心が12%つきます'],
    sew: ['ぬいもの上手', '戦いに勝つたびに、かばんのマスを1つ多く広げられます']
  };
  // 主人公: bag=はじめに開いているマス（7×6）
  const H = {
    usa: { n: 'うさぎの剣士', d: '相手の攻撃を、10回に1回ほどよけます', sp: 'はやわざ', sd: '3秒間、かばんの品がすべて2.5ばいの速さになります', items: ['wsword', 'apple', 'dagger'], bag: ['.......', '.......', '.XXXX..', '.XXXX..', '.XXXX..', '.......'], need: 0 },
    kuma: { n: 'くまの料理人', d: '食べ物の効きめが、35%ふえます', sp: 'いただきます', sd: 'かばんの食べ物が、すべてすぐにはたらきます', items: ['pan', 'onigiri', 'apple'], bag: ['.......', '.......', '..XXX..', '.XXXXX.', '..XXXX.', '.......'], need: 5 },
    kame: { n: 'かめのよろい職人', d: '戦いのはじめに「よろい」が12つきます', sp: 'たいあたり', sd: 'いまの「よろい」と同じだけのダメージをあたえます', items: ['wshield', 'club', 'cap'], bag: ['.......', '..XXX..', '..XXX..', '..XXX..', '..XXX..', '.......'], need: 12 },
    kitsu: { n: 'きつねの魔法使い', d: '戦いのはじめに「まりょく」が3つきます', sp: 'ほしふらし', sd: 'まりょくをすべて使い、1につき大きなダメージをあたえます', items: ['staff', 'mstone', 'mstone'], bag: ['.......', '..XXX..', '..X.X..', '..XXX..', '..XXXX.', '.......'], need: 20 },
    hari: { n: 'はりねずみの薬師', d: '薬が、はじめにもう1回はたらきます', sp: 'どくばくはつ', sd: '相手の「どく」の4ばいのダメージをあたえます。どくは残ります', items: ['greenp', 'dagger', 'mush'], bag: ['.......', '.......', '.XX.XX.', '.XXXXX.', '..XXX..', '.......'], need: 30 }
  };
  // 土地: rule=土地のきまり
  const L = {
    field: { n: 'そよかぜ草原', rule: '', d: '旅のはじまりの、おだやかな草原です' },
    ice: { n: 'こおりの山', rule: 'ice', d: 'おたがいに「こおり」が4ついて始まります' },
    fire: { n: 'ほのおの谷', rule: 'fire', d: '5秒ごとに、おたがいに「もえる」が2つきます' },
    bog: { n: 'どくの沼', rule: 'bog', d: '体力の回復が、おたがいに半分になります' },
    castle: { n: 'よふけの城', rule: 'castle', d: '4秒ごとに、こちらの品が1つ、1.5秒止まります' }
  };
  // 敵: [名前, 土地, 体力の倍率, 絵, 色, 技[[名前, 秒, ops, 大技か]], { start, half, thorns… }, ひとこと], 種類 n=ふつう e=つよい b=ボス
  const E = {
    slime: ['はっぱスライム', 'field', 1, 'slime', '#ff9fb8', [['たいあたり', 2, [['dmg', 5]]]], {}, 'くせのない相手です', 'n'],
    hachi: ['はちの兵士', 'field', 0.8, 'bee', '#ffd34d', [['はり', 1.3, [['dmg', 2]]], ['どくばり', 4, [['poison', 1]]]], {}, '手数が多い相手。「とげ」がよく効きます', 'n'],
    ino: ['いのしし', 'field', 1.15, 'boar', '#a8714a', [['つき', 2.6, [['dmg', 5]]], ['大とっしん', 7, [['dmg', 16]], 1]], {}, '7秒ごとの大とっしんに、「よろい」をためて備えましょう', 'n'],
    kinoko: ['ねむりだけ', 'field', 1.1, 'mush', '#e06a6a', [['ほうし', 3, [['dmg', 4]]], ['ねむりごな', 5, [['stop', 2]]]], {}, '品を1つずつ止めてきます。品の数でおぎないましょう', 'n'],
    karasu: ['ぬすっとカラス', 'field', 1.3, 'bird', '#4a4a63', [['くちばし', 1.5, [['dmg', 4]]], ['羽のかぜ', 5, [['crack', 20], ['dmg', 6]]]], { start: [['power', 1]] }, 'よろいをこわしてきます。回復で耐えるのがおすすめです', 'e'],
    kingslime: ['おもちスライム王', 'field', 1.75, 'king', '#a56be0', [['のしかかり', 2.2, [['dmg', 6]]], ['ぷるぷる', 4, [['block', 6]]], ['大ジャンプ', 8, [['dmg', 18]], 1]], { half: [['heal', 0.2], ['power', 2]] }, '体力が半分になると、回復して力が上がります', 'b'],
    hachiq: ['じょおうばち', 'field', 1.5, 'beeq', '#ffb52e', [['はりの雨', 1.2, [['dmg', 3]]], ['毒のみつ', 3.5, [['poison', 1]]], ['なかまをよぶ', 6, [['power', 1]]]], {}, '長引くほど強くなります。短い時間で勝負しましょう', 'b'],
    yuki: ['ゆきだるま', 'ice', 1.2, 'snow', '#eef6ff', [['ゆきだま', 2, [['dmg', 4], ['cold', 1]]]], { start: [['block', 20]] }, '「もえる」で早めにとかしましょう', 'n'],
    peng: ['ペンギン兵', 'ice', 0.95, 'peng', '#3d5a85', [['やり', 1.6, [['dmg', 5]]], ['すべりこみ', 6, [['dmg', 14]], 1]], {}, '大技の前に「よろい」をためましょう', 'n'],
    tsurara: ['つららこうもり', 'ice', 0.85, 'bat', '#7fb8e8', [['つらら', 1.4, [['dmg', 3]]], ['つめたい風', 4, [['cold', 3]]]], {}, 'こおりで品がおそくなります', 'n'],
    ishii: ['氷の岩', 'ice', 1.25, 'rock', '#9fc7e6', [['ころがる', 3, [['dmg', 10]]], ['かたまる', 3.4, [['block', 12]]]], {}, 'よろいが厚い相手。「どく」はよろいを通りぬけます', 'n'],
    ookami: ['ふぶきおおかみ', 'ice', 1.45, 'wolf', '#c4d6ea', [['かみつき', 1.4, [['dmg', 6]]], ['とおぼえ', 5, [['power', 1], ['cold', 2]]]], {}, 'だんだん強くなる、速い相手です', 'e'],
    yeti: ['ゆきおとこ', 'ice', 2, 'yeti', '#e6f0fa', [['なぐる', 2, [['dmg', 8]]], ['こおりのいき', 5, [['cold', 4]]], ['大ゆきだま', 9, [['dmg', 26], ['stop', 2]], 1]], { half: [['block', 30]] }, '9秒ごとの大ゆきだまに注意しましょう', 'b'],
    hinotama: ['火の玉', 'fire', 0.8, 'flame', '#ff8a3c', [['ひのこ', 2, [['burn', 2]]], ['ぶつかる', 2.6, [['dmg', 5]]]], {}, '「もえる」は時間でへります。よろいでも防げます', 'n'],
    tokage: ['ひふきとかげ', 'fire', 1, 'lizard', '#e0683c', [['ひっかき', 1.5, [['dmg', 4]]], ['ひをふく', 4, [['burn', 4]]]], {}, '回復を用意しておくと安心です', 'n'],
    golem: ['いわおとこ', 'fire', 1.35, 'rock', '#9a6a5a', [['げんこつ', 3, [['dmg', 11]]], ['岩のよろい', 4, [['block', 14]]]], { start: [['block', 25]] }, 'よろいをこわすか、「どく」で通りぬけましょう', 'n'],
    bakudan: ['ぱんぱん石', 'fire', 0.9, 'bombm', '#5b5566', [['ころがる', 2.4, [['dmg', 4]]], ['だいばくはつ', 11, [['dmg', 45]], 1]], {}, '11秒でばくはつします。それまでに倒しましょう', 'n'],
    kabuto: ['ようがんカブト', 'fire', 1.5, 'beetle', '#c23f2e', [['つのづき', 2, [['dmg', 9]]], ['もえる角', 5, [['burn', 5]]]], { start: [['thorns', 2], ['block', 30]] }, '「とげ」があります。手数の多い武器には向きません', 'e'],
    dragonb: ['ほのおの竜', 'fire', 2, 'dragon', '#d9432f', [['つめ', 1.8, [['dmg', 8]]], ['ひのいき', 5, [['burn', 7]]], ['ほのおのうず', 9, [['dmg', 22], ['burn', 5]], 1]], { half: [['power', 3]] }, '火への備えに「よろい」がたくさんほしい相手です', 'b'],
    kaeru: ['どくがえる', 'bog', 1, 'frog', '#7fbf4a', [['したパンチ', 1.8, [['dmg', 5]]], ['どくのあわ', 4, [['poison', 1]]]], {}, '長引くと「どく」がたまります', 'n'],
    hebi: ['ぬまへび', 'bog', 0.95, 'snake', '#6a9a5a', [['かみつく', 2.6, [['dmg', 6], ['poison', 1]]]], {}, '短い時間で倒しましょう', 'n'],
    kumo: ['いとはきぐも', 'bog', 0.95, 'spider', '#6a5a8a', [['ひっかき', 1.5, [['dmg', 4]]], ['いと', 3.5, [['stop', 2]]]], {}, '品を止めてきます。1つの品にたよらないようにしましょう', 'n'],
    hana: ['ひとくいばな', 'bog', 1.15, 'plant', '#d95f8d', [['かみつき', 2.4, [['dmg', 7], ['heal', 4]]], ['いばら', 5, [['thorns', 1]]]], { start: [['thorns', 1]] }, 'かみつくたびに回復します', 'n'],
    numa: ['ぬまのぬし', 'bog', 1.5, 'slime', '#5a7a4a', [['どろ', 2, [['dmg', 6], ['cold', 1]]], ['どくのきり', 4, [['poison', 2]]]], { start: [['regen', 2]] }, '自分で回復します。一気に攻めましょう', 'e'],
    gama: ['大ガマせんにん', 'bog', 1.9, 'frogk', '#5a9a3a', [['したパンチ', 1.7, [['dmg', 7]]], ['どくのゆ', 4, [['poison', 2]]], ['まるのみ', 9, [['dmg', 20], ['heal', 20], ['stop', 2]], 1]], {}, 'どくがたまる前に決着をつけましょう', 'b'],
    obake: ['おばけ', 'castle', 0.9, 'ghost', '#dfe6ff', [['ひやり', 1.7, [['dmg', 5], ['cold', 1]]]], { dodge: 0.25 }, '攻撃を4回に1回よけます。「どく」はよけられません', 'n'],
    gai: ['ガイコツ兵', 'castle', 1, 'skull', '#efe8d6', [['ほねの剣', 1.6, [['dmg', 6]]], ['ほねなげ', 5, [['dmg', 8], ['dmg', 8]]]], { half: [['heal', 0.25]] }, '体力が半分になると、1度だけ組み直して回復します', 'n'],
    yoroi: ['からっぽ鎧', 'castle', 1.2, 'knight', '#8a94ab', [['大剣', 2.8, [['dmg', 13]]], ['かまえる', 3.5, [['block', 14]]]], { start: [['block', 35]] }, 'よろいがとても厚い相手です', 'n'],
    majo: ['いたずら魔女', 'castle', 0.95, 'witch', '#8a5ab8', [['まほうだま', 2.2, [['dmg', 6]]], ['のろい', 4, [['stop', 2], ['poison', 1]]], ['大まほう', 8, [['dmg', 20]], 1]], {}, '大まほうの前に倒しきりましょう', 'n'],
    kurok: ['くろい騎士', 'castle', 1.5, 'knight', '#4a4560', [['くろい剣', 1.7, [['dmg', 9]]], ['かまえる', 4, [['block', 16]]], ['ちからため', 6, [['power', 2]]]], { start: [['block', 20]] }, '攻めも守りも強い相手です', 'e'],
    maou: ['よふけの王', 'castle', 2.3, 'maou', '#5a3f8a', [['やみの手', 1.7, [['dmg', 9]]], ['のろいのうた', 4, [['poison', 1], ['cold', 2]]], ['とこやみ', 6, [['stop', 3], ['block', 20]]], ['よるのとばり', 10, [['dmg', 38]], 1]], { half: [['heal', 0.15], ['power', 3]] }, '10秒ごとの「よるのとばり」がとても強力です', 'b']
  };
  // 道中で起きること
  const R = {
    chest: ['たから箱', '品物を3つの中から1つもらえます'],
    spring: ['きよめの泉', '最大体力が12ふえます'],
    smith: ['かじ屋', '品物を1つ、★をつけて強くできます'],
    market: ['やすうり市', 'この日のお店が、すべて半額になります'],
    cloth: ['布屋さん', 'かばんのマスを3つ広げられます'],
    purse: ['落とし物', 'コインを9まいひろいます'],
    trade: ['こうかん屋', '品物を1つ、もっとめずらしい物にかえられます'],
    charm: ['つよい敵', '勝つと「おまもり」を1つえらべます']
  };
  root.Data = { TAGS, I, C, H, L, E, R };
})(typeof window === 'undefined' ? globalThis : window);
