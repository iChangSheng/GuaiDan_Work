/* ==========================================================
   心邮局 · 公共逻辑
   1) 情绪定义   2) 信件本地存储   3) 回信生成引擎   4) 工具函数
   全部纯前端，数据存在浏览器 localStorage
   ========================================================== */

var LETTER_KEY = 'xinpost_letters_v1';
var DRAFT_KEY  = 'xinpost_draft_v1';

/* ---------- 1. 情绪 ---------- */
var MOODS = {
  sunny:  { name:'晴朗',   color:'#FBEFC8', note:'轻轻松松的一天' },
  cloudy: { name:'有点闷', color:'#D9EAF7', note:'说不上来的钝钝感' },
  rainy:  { name:'下雨了', color:'#CFC2EC', note:'想哭，或者已经哭过' },
  windy:  { name:'坐不住', color:'#D5EBDE', note:'心里有东西在乱跑' },
  foggy:  { name:'说不清', color:'#E8E2D8', note:'一团雾，先放着' },
  tired:  { name:'很累',   color:'#F9DCD6', note:'电量真的很低' }
};

/* ---------- 2. 本地存储 ---------- */
function getLetters(){
  try{
    var raw = localStorage.getItem(LETTER_KEY);
    var arr = raw ? JSON.parse(raw) : [];
    if(!Array.isArray(arr)) return [];
    for(var i=0;i<arr.length;i++){
      if(!arr[i].status) arr[i].status = 'sent';   // 旧数据默认视为已投递
    }
    return arr;
  }catch(e){ return []; }
}
function writeLetters(arr){
  try{ localStorage.setItem(LETTER_KEY, JSON.stringify(arr)); }catch(e){}
}
function saveLetter(letter){
  letter.status = letter.status || 'sent';
  var arr = getLetters();
  arr.unshift(letter);
  writeLetters(arr);
  return letter;
}
/* 同 id 则更新，否则新增（草稿反复保存不会出现多条） */
function upsertLetter(letter){
  letter.status = letter.status || 'sent';
  var arr = getLetters(), at = -1;
  for(var i=0;i<arr.length;i++){
    if(String(arr[i].id) === String(letter.id)){ at = i; break; }
  }
  if(at > -1) arr[at] = letter; else arr.unshift(letter);
  writeLetters(arr);
  return letter;
}
function lettersOf(status){
  return getLetters().filter(function(l){ return (l.status || 'sent') === status; });
}
function getLetter(id){
  var arr = getLetters();
  for(var i=0;i<arr.length;i++){ if(String(arr[i].id) === String(id)) return arr[i]; }
  return null;
}
function deleteLetter(id){
  var arr = getLetters().filter(function(l){ return String(l.id) !== String(id); });
  writeLetters(arr);
}
function makeId(){
  return 'L' + Date.now() + Math.floor(Math.random()*900+100);
}
function clearDraft(){ try{ localStorage.removeItem(DRAFT_KEY); }catch(e){} }

/* ---------- 3. 回信引擎 ---------- */
var CRISIS_WORDS = ['自杀','想死','不想活','活不下去','自残','割腕','跳楼','结束生命','死了算了','不如去死','消失掉','不想存在'];

var RULES = [
  {
    k:['考试','成绩','分数','排名','考砸','不及格','数学','卷子','作业','学习','刷题','中考','高考','月考','补课'],
    label:'学业与考试',
    warm:[
      '我读完了。谢谢你把这些写给我 —— 能把"撑不住了"打出来，本身就需要很大的力气。',
      '被最亲的人误解，往往比考砸本身更难受。所以你现在这么累，不是因为太脆弱，而是因为这件事真的很重。',
      '如果今晚不想再想学习的事，就先什么都不做。想试试的话，可以写下今天你做到的三件小事，哪怕只是"起床了""去上学了""把这封信寄出来了"。'
    ],
    calm:[
      '我们先把两件事分开看：一次成绩波动，不等于你不努力；别人的一句话，也不等于对你的最终评价。',
      '如果愿意，可以记录这次考前的复习时间和具体卡住的章节，用事实而不是情绪去沟通一次，比如"我这次数学花了 6 小时，主要卡在函数"。',
      '今晚只做一件能立刻改善的事：从错题里挑 3 道最想弄懂的，其余的留到明天。'
    ],
    light:[
      '分数这次没站在你这边，但"你有在努力"这件事，我看见啦。',
      '建议把"你就是不努力"这类话存进一个叫"大人随口说说"的文件夹，等考完、心情好的时候再打开，你可能会笑出声。',
      '现在先奖励自己：喝一口水，伸一个长长的懒腰，把卷子翻面扣在桌上。明天再打这一仗。'
    ]
  },
  {
    k:['爸妈','妈妈','爸爸','父母','家里','吵架','骂','唠叨','偏心','管我','不让','管得'],
    label:'家庭沟通',
    warm:[
      '和家里人闹的时候，最难受的是：你其实还在乎他们，也在乎他们怎么看你。',
      '大人说的话，常常是他们自己焦虑的出口，不是对你这个人的判决书。这一点，你需要被提醒很多次。',
      '今晚可以不解释、不争辩。等情绪退潮了，再用"我"开头说一句，比如"你那么说的时候，我挺难受的"。'
    ],
    calm:[
      '先区分：这是"事实冲突"还是"情绪冲突"。事实冲突（比如手机时间）可以谈规则，情绪冲突只能先降温。',
      '可以试着找一个中立的大人做缓冲：姑姑、班主任、心理老师。他们不站队，只帮你们把话传清楚。',
      '如果家里存在打骂、威胁，这不是"家务事"，请告诉一个可信的成年人，或者拨打 12355。'
    ],
    light:[
      '跟爸妈的沟通，有时候像两台老式打印机同时工作——都在响，谁都听不清谁。',
      '你可以把想说的话先写下来，等他们不那么"高压锅"的时候再递过去，效果常常比当场吵好。',
      '今天先别赢这场辩论，先让自己吃饱、洗个热水澡。你有权先照顾自己。'
    ]
  },
  {
    k:['同学','朋友','孤立','排挤','被欺负','霸凌','嘲笑','背后说','没人理','不合群','社恐','孤独'],
    label:'同伴关系',
    warm:[
      '被排除在外的感觉，会让人怀疑"是不是我不好"。我想很明确地告诉你：不是。',
      '一个人孤单，不等于你不可爱，很多时候只是还没遇到能听懂你的人。',
      '如果这些事已经持续发生、让你害怕去学校，那就不是"同学之间的小摩擦"，请告诉老师或家长，这不是告状，是保护自己。'
    ],
    calm:[
      '先把情况具体化：是谁、在什么场合、发生了几次。事实越清楚，你越有底气求助。',
      '记录截图、保留聊天记录，找一位你信任的老师说明情况，必要时请家长一起出面。',
      '同时给自己找一个小阵地：社团、球队、某个兴趣群，哪怕只有一个人在，也能撑住你。'
    ],
    light:[
      '合不合群这件事，有点像食堂打饭——有的人天生爱排队，有的人就想打包回教室吃，都正常。',
      '你不必为了被喜欢而变成另一个人，那样的朋友也不会是真正的朋友。',
      '今天先做一件小小的"连接"：和一个人说三句话，哪怕只是"这题你会吗"。'
    ]
  },
  {
    k:['喜欢','暗恋','表白','分手','恋爱','他','她','心动','失恋'],
    label:'心动与喜欢',
    warm:[
      '心动是很珍贵的感受，它说明你有能力喜欢别人，这本身不是错。',
      '如果对方没有回应，难受是正常的，不需要假装无所谓。喜欢过一个人，不代表你要为结果负责。',
      '你可以把这段心情留在信里，不必立刻做决定。时间会帮你把它变成一个故事，而不是一道伤口。'
    ],
    calm:[
      '可以先问自己：我想要的是这段关系，还是"被喜欢"的感觉？这两个答案会指向不同的行动。',
      '不打扰、不纠缠，是对彼此的保护。把注意力挪一部分回自己身上，是最有效的恢复方式。',
      '如果这件事已经影响到吃饭、睡觉、上课，请和信任的人聊一聊，不要一个人消化。'
    ],
    light:[
      '喜欢一个人的时候，大脑像开了外挂，连他咳嗽一声你都能分析出三层深意，很正常。',
      '冷淡期建议：把他的社交主页先设成"不常看"，给自己一点缓冲。',
      '去跑个步、打一局游戏、听听歌。心跳这件事，运动也能给你。'
    ]
  },
  {
    k:['丑','胖','矮','讨厌自己','没用','废物','自卑','比不上','不够好','身材','脸上','长相'],
    label:'自我形象',
    warm:[
      '你信里对自己的那些话，如果换成一个朋友对你说，你会心疼他吧？那也请你心疼一下自己。',
      '青春期身体变化很快，你现在看到的样子，只是中途的样子，不是最终的样子。',
      '你值得被喜欢的原因，从来不只是长相或者成绩。我知道你现在不信，但这句话是真的。'
    ],
    calm:[
      '把"我很差"换成具体描述，比如"我这次演讲紧张到卡壳"。模糊的自我否定最伤人，具体的问题才可改。',
      '每天记录一件"我做到了"的小事，两周后你会发现证据和你的结论是相反的。',
      '如果对身体的不满已经影响到进食、照镜子、出门，请一定告诉家长或医生，这不是矫情。'
    ],
    light:[
      '青春期照镜子有个 bug：镜头永远自动加了"放大缺点"滤镜。',
      '你可以试试把手机相册里最喜欢的一张自己设成壁纸，天天看一眼，抵抗一下那个滤镜。',
      '今天少说一句"我好丑"，多说一句"我有点累"。你不需要完美才配被善待。'
    ]
  },
  {
    k:['累','睡','失眠','熬夜','困','没力气','撑不住','压力','焦虑','慌','喘不过','emo','难过','不开心'],
    label:'情绪与疲惫',
    warm:[
      '累不是懒，是你的电量真的低了。这时候需要的不是"加油"，是"先充一会儿电"。',
      '你已经在很努力地撑着了，能写这封信，说明你还在为自己找出口，这很了不起。',
      '今晚可以只做一件事：早点睡。剩下的，明天的心邮局还在。'
    ],
    calm:[
      '把压力源列出来，圈出你能控制的那 1~2 个，其余的暂时标成"不是今晚的问题"。',
      '睡眠优先：睡前一小时离开屏幕，把担心的事写在纸上，告诉自己"已经记下来了，明天处理"。',
      '如果这种状态持续两周以上，影响到吃饭、睡觉、上课，建议去学校心理中心聊一次。'
    ],
    light:[
      '你的电量条现在可能是红色的，红色的时候硬要跑大型游戏，只会闪退。',
      '今日任务清单建议只留一项：好好睡一觉。完成即满分。',
      '喝点温水，把肩膀放松一下，别在深夜里解决人生问题——深夜的判断力不太可靠。'
    ]
  }
];

var GENERIC = {
  warm:[
    '我认真读完了。你愿意写下来，就已经在照顾自己了。',
    '我不知道全部细节，但我知道此刻的你是真的不好受。这种难受不需要被证明合理，它存在，就值得被接住。',
    '如果愿意，可以再写一点点：这件事最让你难受的是哪一部分？不想写也没关系，我在这里。'
  ],
  calm:[
    '我们把它拆小一点：现在最困扰你的是一件事，还是好几件事叠在一起？',
    '可以试着写下"我能控制的"和"我控制不了的"两列，先从第一列里挑一件小事做。',
    '如果这种状态持续很久，找一个真实的人聊聊会更有效——心理老师、信任的老师，或者 12355。'
  ],
  light:[
    '收到！这封信我读了三遍，确认你不是在无理取闹，你是真的有点撑。',
    '建议今天给自己发一张"免战牌"：不解决任何大问题，只负责吃饭、喝水、睡觉。',
    '明天再战。今晚你只需要被好好对待，包括被你自己。'
  ]
};

/* 每次回信末尾追加一句随机小行动，保证"每次点都不一样" */
var TAILS = [
  '要不要试试：把此刻的感受写成三个词？',
  '小建议：现在起身接一杯温水，慢慢喝完再回来。',
  '如果愿意，可以把这封信留在信箱里，一周后再读一次。',
  '今天给自己留十分钟，什么都不做，只是发呆。',
  '试试 4-7-8 呼吸：吸气 4 秒、屏住 7 秒、呼气 8 秒，做 3 轮。',
  '可以写下今天一件"还行"的小事，哪怕很小。',
  '如果你愿意，明天再写一封，告诉我今天怎么样了。',
  '先把手机放远一点，闭上眼睛数 30 秒，让脑子降温。'
];

var OPENERS = [
  '我读完了。',
  '谢谢你愿意写下来。',
  '我在。先不急着解决什么。',
  '这封信我认真看过了。'
];

function pick(arr){ return arr[Math.floor(Math.random()*arr.length)]; }

function isCrisis(text){
  for(var i=0;i<CRISIS_WORDS.length;i++){
    if(text && text.indexOf(CRISIS_WORDS[i]) > -1) return true;
  }
  return false;
}

function matchRule(text){
  var best = null, bestScore = 0;
  for(var i=0;i<RULES.length;i++){
    var r = RULES[i], score = 0;
    for(var j=0;j<r.k.length;j++){
      if(text.indexOf(r.k[j]) > -1) score += r.k[j].length;
    }
    if(score > bestScore){ bestScore = score; best = r; }
  }
  return best;
}

/**
 * 生成三个版本的回信
 * @param {string} text 信件正文
 * @returns {{warm:string[],calm:string[],light:string[],crisis:boolean,mood:string}}
 */
function buildReply(text){
  var crisis = isCrisis(text);
  var rule = matchRule(text || '');
  var topic = rule ? rule.label : '此刻的心情';

  if(crisis){
    return {
      crisis:true,
      topic:'需要真人接住',
      warm:[
        '我停下来，不继续"聊天"了。你写下的这些话，值得被一个真实的人认真接住。',
        '现在最要紧的不是想通，而是安全。如果你此刻有伤害自己的冲动，请先离开危险的地方，去一个有人的房间。',
        '请立刻联系：全国心理援助热线 12356，青少年服务台 12355；如果正在发生危险，请拨打 110 或 120。',
        '也可以告诉一个你信任的大人——父母、老师、宿管、亲戚都行。让他们知道你现在很难受，这不是添麻烦。'
      ],
      calm:[
        '你信里出现了需要被认真对待的信号。作为 AI，我不能、也不应该独自处理它。',
        '请优先做三件事：离开可能伤害自己的物品与环境；联系一个此刻能陪着你的人；拨打 12356（心理援助）或 12355（青少年服务台）。',
        '如果已经发生了伤害，或你有明确的计划，请立即拨打 120 / 110，或直接去最近的医院急诊。',
        '学校心理老师通常可以做紧急约谈，明天一早可以直接去找他/她。'
      ],
      light:[
        '这条我不打算用轻松的语气回你，因为你说的这件事很重。',
        '先别一个人扛：现在就去敲一个门，找一个大人待在你身边，哪怕只是坐着不说话。',
        '随时可以打 12356 或 12355，电话那头是真人，会听你说完。紧急情况打 110 / 120。',
        '等你安全了，随时回来写信，我会一直在。'
      ]
    };
  }

  var base = rule || GENERIC;
  function compose(version){
    var arr = (base[version] || GENERIC[version]).slice();
    var first = arr[0];
    // 首段本身已经在表达"读完了/谢谢你"，就不重复开场白
    if (first.indexOf('谢谢') === -1 && first.indexOf('我读完') === -1 && first.indexOf('我在这里') === -1) {
      arr[0] = pick(OPENERS) + ' ' + first;
    }
    arr.push(pick(TAILS));
    return arr;
  }
  return { crisis:false, topic:topic, warm:compose('warm'), calm:compose('calm'), light:compose('light') };
}

/* ---------- 4. 工具 ---------- */
function esc(str){
  return String(str == null ? '' : str)
    .replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')
    .replace(/"/g,'&quot;').replace(/'/g,'&#39;');
}
function fmtTime(ts){
  var d = new Date(ts);
  var p = function(n){ return n < 10 ? '0'+n : ''+n; };
  return d.getFullYear() + '.' + p(d.getMonth()+1) + '.' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
}
function timeAgo(ts){
  var diff = Date.now() - ts;
  var m = Math.floor(diff/60000);
  if(m < 1) return '刚刚';
  if(m < 60) return m + ' 分钟前';
  var h = Math.floor(m/60);
  if(h < 24) return h + ' 小时前';
  var d = Math.floor(h/24);
  if(d < 30) return d + ' 天前';
  return fmtTime(ts).slice(0,10);
}
function moodOf(key){
  return MOODS[key] || MOODS.foggy;
}
function param(name){
  var m = new RegExp('[?&]' + name + '=([^&#]*)').exec(location.search);
  return m ? decodeURIComponent(m[1]) : '';
}

/* 滚动揭示 */
function initReveal(){
  var els = document.querySelectorAll('.reveal');
  if(!('IntersectionObserver' in window)){
    for(var i=0;i<els.length;i++) els[i].classList.add('in');
    return;
  }
  var io = new IntersectionObserver(function(entries){
    entries.forEach(function(e){
      if(e.isIntersecting){ e.target.classList.add('in'); io.unobserve(e.target); }
    });
  }, { threshold:.1, rootMargin:'0px 0px -30px 0px' });
  for(var j=0;j<els.length;j++) io.observe(els[j]);
}
