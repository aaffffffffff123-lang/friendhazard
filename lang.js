// Shared by the street, boarding house and bathhouse.
const FHLocale = (() => {
  const copy = {
    "친구하자드 — 자존감 연구소": ["Friend Hazard — Self-Esteem Lab", "トモダチハザード — 自尊心研究所", "友化危机 — 自尊研究所", "友化危機 — 自尊研究所"],
    "거리로 돌아가기": ["Return to the street", "通りに戻る", "回到街上", "回到街上"],
    "기초 검사실": ["Screening", "基礎検査室", "基础检查室", "基礎檢查室"],
    "자기 평가실": ["Self-Assessment", "自己評価室", "自我评估室", "自我評估室"],
    "대인관계 연구실": ["Social Relations", "対人関係研究室", "人际关系研究室", "人際關係研究室"],
    "옥상": ["Roof", "屋上", "天台", "頂樓"],
    "관계자 외 출입금지": ["Staff only", "関係者以外立入禁止", "闲人免进", "閒人免進"],
    "다가오는 사람을 톡!": ["Tap approaching people!", "近づく人をタップ！", "点击靠近的人！", "點擊靠近的人！"],
    "친구하자드 — 자존감 연구소.": ["Friend Hazard, inside the Self-Esteem Lab.", "トモダチハザードの自尊心研究所ステージ。", "友化危机的自尊研究所关卡。", "友化危機的自尊研究所關卡。"],
    "저격총": ["Sniper rifle", "狙撃銃", "狙击枪", "狙擊槍"],
    "조준경": ["Scope", "スコープ", "瞄准镜", "瞄準鏡"],
    "오른쪽 클릭": ["Right click", "右クリック", "右键", "右鍵"],
    "약국": ["Pharmacy", "薬局", "药店", "藥局"],
    "카페": ["Café", "カフェ", "咖啡馆", "咖啡館"],
    "식당": ["Diner", "食堂", "餐馆", "餐館"],
    "꽃집": ["Flowers", "花屋", "花店", "花店"],
    "역": ["Subway", "駅", "地铁站", "捷運站"],
    "총 내려놓기": ["Put down rifle", "銃を置く", "放下枪", "放下槍"],
    "친구하자드": ["Friend Hazard", "トモダチハザード", "友化危机", "友化危機"],
    "친구하자드 — 집": ["Friend Hazard — Home", "トモダチハザード — 自宅", "友化危机 — 住处", "友化危機 — 住處"],
    "친구하자드 — 찜질방": ["Friend Hazard — Bathhouse", "トモダチハザード — チムジルバン", "友化危机 — 汗蒸房", "友化危機 — 汗蒸房"],
    "인간들의 정신건강이 악화되어 정신건강한 사람이 희귀해진 근미래, 정신건강 1급인 나에게 사람들이 친구해 달라며 몰려온다.": ["In a near future where good mental health is rare, I’m rated Grade 1. Now everyone wants to be my friend.", "心を病む人が増え、健やかな心の持ち主が珍しくなった近未来。「心の健康度1級」の私に、人々が「友だちになって」と押し寄せる。", "在心理健康的人已成少数的近未来，我被评为心理健康一级。人们蜂拥而来，都想和我交朋友。", "在心理健康的人已成少數的近未來，我被評為心理健康一級。人們蜂擁而來，都想和我交朋友。"],
    "친구하자드 — 집 안.": ["Friend Hazard, inside the boarding house.", "トモダチハザードの下宿ステージ。", "友化危机的出租屋关卡。", "友化危機的出租屋關卡。"],
    "친구하자드 — 찜질방.": ["Friend Hazard, inside the Korean bathhouse.", "トモダチハザードのチムジルバンステージ。", "友化危机的韩式汗蒸房关卡。", "友化危機的韓式汗蒸房關卡。"],
    "언어": ["Language", "言語", "语言", "語言"],
    "자동": ["Auto", "自動", "自动", "自動"],
    "3D 화면을 시작할 수 없어요.": ["Couldn’t start 3D graphics.","3D画面を起動できませんでした。","无法启动 3D 画面。","無法啟動 3D 畫面。"],
    "WebGL을 지원하는 브라우저에서 다시 열어 주세요.": ["Open the game in a browser that supports WebGL.","WebGLに対応したブラウザで開き直してください。","请用支持 WebGL 的浏览器重新打开游戏。","請用支援 WebGL 的瀏覽器重新開啟遊戲。"],
    "다시 시도": ["Try again","もう一度試す","重试","重試"],
    "시작": ["Start", "はじめる", "开始", "開始"],
    "친구 요청 거절": ["Friend requests declined", "断った友だち申請", "已拒绝的好友申请", "已拒絕的好友邀請"],
    "게임 화면": ["Game view", "ゲーム画面", "游戏画面", "遊戲畫面"],
    "무기": ["Use weapon", "攻撃", "使用武器", "使用武器"],
    "생일파티": ["Birthday Party", "誕生日パーティー", "生日派对", "生日派對"],
    "친구를 새로 사귀었습니다.": ["You made a new friend.", "新しい友だちができました。", "你交到了新朋友。", "你交到了新朋友。"],
    "방금": ["Just now", "たった今", "刚刚", "剛剛"],
    "친구를 구해 주세요.": ["Save your friend.", "友だちを助けて！", "快救救朋友！", "快救救朋友！"],
    "정신건강 등급 판정서": ["Mental Health Assessment", "心の健康度判定書", "心理健康等级鉴定书", "心理健康等級鑑定書"],
    "제 20XX-04417호": ["No. 20XX-04417", "第20XX-04417号", "第20XX-04417号", "第20XX-04417號"],
    "판정 등급": ["Grade", "判定等級", "评定等级", "評定等級"],
    "정신건강": ["Mental Health", "心の健康度", "心理健康", "心理健康"],
    "1급": ["Grade 1", "1級", "一级", "一級"],
    "2급": ["Grade 2", "2級", "二级", "二級"],
    "3급": ["Grade 3", "3級", "三级", "三級"],
    "특이사항": ["Remarks", "特記事項", "备注", "備註"],
    "없음": ["None", "なし", "无", "無"],
    "위 사람은 정신이 건강하므로 「특별관리 보호대상」으로 지정함.": ["The above individual is mentally healthy and is hereby designated a “Person Under Special Protection.”", "上記の者は精神が健全であると認め、ここに「特別管理保護対象者」に指定する。", "上述人员心理健康，现指定为“特别管理保护对象”。", "上述人員心理健康，現指定為「特別管理保護對象」。"],
    "국가정신건강등급심사원": ["National Mental Health Ratings Bureau", "国家精神健康等級審査院", "国家心理健康等级评审院", "國家心理健康等級評審院"],
    "건": ["", "件", "份", "份"],
    "다시하기": ["Play again", "もう一度遊ぶ", "再玩一次", "再玩一次"],
    "일시정지": ["Pause", "一時停止", "暂停", "暫停"],
    "계속하기": ["Resume", "つづける", "继续", "繼續"],
    "일시정지 (Esc / P)": ["Pause (Esc / P)", "一時停止（Esc / P）", "暂停（Esc / P）", "暫停（Esc / P）"],
    "가상 콘솔 HyeomStation": ["HyeomStation virtual console", "架空のゲーム機 HyeomStation", "虚拟游戏机 HyeomStation", "虛擬遊戲機 HyeomStation"],
    "혐규오락실": ["Hyeomgyu Arcade", "ヒョムギュのゲーセン", "嫌圭游戏厅", "嫌圭遊戲廳"],
    "혐규오락실 — 다른 게임 하러 가기": ["Play another game at Hyeomgyu Arcade", "ヒョムギュのゲーセンで別のゲームを遊ぶ", "到嫌圭游戏厅玩其他游戏", "到嫌圭遊戲廳玩其他遊戲"],
    "소리 켜기": ["Turn sound on", "音をオンにする", "开启声音", "開啟音效"],
    "소리 끄기": ["Mute sound", "音をオフにする", "关闭声音", "關閉音效"],
    "게임을 불러오지 못했습니다. 인터넷 연결을 확인하고 새로고침해 주세요.": ["The game couldn’t load. Check your connection and reload.", "ゲームを読み込めませんでした。通信環境を確認して、再読み込みしてください。", "游戏加载失败。请检查网络后刷新页面。", "遊戲載入失敗。請檢查網路後重新整理頁面。"],
    "3D 화면을 불러오지 못했습니다. 인터넷 연결을 확인하고 새로고침해 주세요.": ["The 3D scene couldn’t load. Check your connection and reload.", "3D画面を読み込めませんでした。通信環境を確認して、再読み込みしてください。", "3D 场景加载失败。请检查网络后刷新页面。", "3D 場景載入失敗。請檢查網路後重新整理頁面。"],
    "인간들의 정신건강이 악화되어": ["In the near future, mental health has declined.", "人々の心が疲れ果て、", "在不远的将来，人们的心理健康日益恶化。", "在不遠的將來，人們的心理健康日益惡化。"],
    "정신건강한 사람이 희귀해진 근미래": ["A healthy mind is a rare thing.", "健やかな心の持ち主が珍しくなった近未来。", "心理健康的人已寥寥无几。", "心理健康的人已寥寥無幾。"],
    "국가는 이들을 특별관리 보호대상으로 지정하고 등급을 매기기 시작했다.": ["The state places these people under special protection and assigns each a grade.", "国はそんな人々を「特別管理保護対象者」に指定し、等級をつけ始めた。", "国家将这些人列为“特别管理保护对象”，开始划分等级。", "國家將這些人列為「特別管理保護對象」，開始劃分等級。"],
    "나는 정신건강 1급이다.": ["My mental health is Grade 1.", "私の心の健康度は、1級だ。", "我的心理健康是一级。", "我的心理健康是一級。"],
    "정신건강한 사람이다…!": ["Someone with a healthy mind…!", "心が健康な人だ……！", "是个心理健康的人……！", "是個心理健康的人……！"],
    "친구해주세요…": ["Please be my friend…", "友だちになってください……", "请和我做朋友吧……", "請跟我做朋友吧……"],
    "친구해주세요!": ["Be my friend!", "友だちになってください！", "和我做朋友吧！", "跟我做朋友吧！"],
    "싫어.": ["No.", "イヤだ。", "我才不要。", "我才不要。"],
    "오늘은 회원님의 생일입니다.": ["It’s your birthday today.", "今日はあなたの誕生日です。", "今天是你的生日。", "今天是你的生日。"],
    "오늘은 친구의 생일입니다.": ["It’s your friend’s birthday today.", "今日は友だちの誕生日です。", "今天是你朋友的生日。", "今天是你朋友的生日。"],
    "화면을 누르면 이어집니다": ["Tap to continue", "タップでつづきから", "轻触屏幕继续", "輕觸螢幕繼續"],
    "클릭하거나 키를 누르면 이어집니다": ["Click or press a key to continue", "クリックまたはキー入力でつづきから", "点击或按任意键继续", "點擊或按任意鍵繼續"],
    "관통탄": ["Piercing rounds", "貫通弾", "穿透弹", "貫穿彈"],
    "관통": ["Pierce", "貫通", "穿透", "貫穿"],
    "충격탄": ["Impact rounds", "衝撃弾", "冲击弹", "衝擊彈"],
    "파괴": ["Impact", "衝撃", "冲击", "衝擊"],
    "산탄": ["Scattershot", "散弾", "霰弹", "霰彈"],
    "{0} · {1}초": ["{0} · {1}s", "{0} · {1}秒", "{0} · {1}秒", "{0} · {1}秒"],
    "20XX년 {0}월 {1}일": ["{0}/{1}/20XX", "20XX年{0}月{1}日", "20XX年{0}月{1}日", "20XX年{0}月{1}日"],
    "제 20XX-{0}호": ["No. 20XX-{0}", "第20XX-{0}号", "第20XX-{0}号", "第20XX-{0}號"],
    "마음": ["Mental", "心の", "心理", "心理"],
    "건강": ["Health", "健康", "健康", "健康"],
    "건강한": ["Healthy", "健やかな", "健康", "健康"],
    "관계": ["Bonds", "人間関係", "关系", "關係"],
    "건강한 인간관계가 당신을 건강하게 합니다.": ["Healthy relationships keep you healthy.", "健やかな人間関係が、あなたを健やかにします。", "健康的人际关系让你更健康。", "健康的人際關係讓你更健康。"],
    "마음이 건강한 사람을 곁에 두세요": ["Keep people with healthy minds close.", "心が健康な人をそばに置きましょう。", "让心理健康的人留在你身边。", "讓心理健康的人留在你身邊。"],
    "나를 아프게 하는 관계는 정리하세요": ["Cut ties that hurt you.", "あなたを傷つける関係は整理しましょう。", "结束让你痛苦的关系。", "結束讓你痛苦的關係。"],
    "건강한 인간관계가": ["Healthy relationships", "健やかな人間関係が", "健康的人际关系", "健康的人際關係"],
    "당신을 건강하게": ["keep you", "あなたを健やかに", "让你", "讓你"],
    "합니다.": ["healthy.", "します。", "更健康。", "更健康。"],
    "마음이 건강한": ["Keep people", "心が健康な", "让心理健康的人", "讓心理健康的人"],
    "사람을": ["with healthy minds", "人をそばに", "留在", "留在"],
    "곁에 두세요": ["close.", "置きましょう。", "你身边。", "你身邊。"],
    "나를 아프게 하는": ["Cut ties", "あなたを傷つける", "让你痛苦的", "讓你痛苦的"],
    "관계는": ["that hurt", "関係は整理", "关系，该", "關係，該"],
    "정리하세요": ["you.", "しましょう。", "结束了。", "結束了。"],
    "에스팀랩": ["Esteem Lab", "エスティームラボ", "自尊实验室", "自尊實驗室"],
    "자존감 연구소": ["Self-Esteem Research", "自尊感情研究所", "自尊研究所", "自尊研究所"],
    "정신건강 캠페인": ["Mental Health Campaign", "心の健康キャンペーン", "心理健康宣传活动", "心理健康宣導活動"],
    "♨  찜질방": ["♨  BATHHOUSE", "♨  チムジルバン", "♨  汗蒸房", "♨  汗蒸房"],
    "권총": ["Pistol", "ハンドガン", "手枪", "手槍"],
    "산탄총": ["Shotgun", "ショットガン", "霰弹枪", "霰彈槍"],
    "로켓런처": ["Rocket launcher", "ロケットランチャー", "火箭筒", "火箭筒"],
    "고시원": ["Boarding house", "コシウォン", "考试院", "考試院"],
    "산탄총 영구 장착": ["Permanent shotgun", "ショットガン常時装備", "永久装备霰弹枪", "永久裝備霰彈槍"],
    "로켓런처 영구 장착": ["Permanent rocket launcher", "ロケットランチャー常時装備", "永久装备火箭筒", "永久裝備火箭筒"],
    "옥상 저격 지원": ["Rooftop sniper support", "屋上からの狙撃支援", "天台狙击支援", "頂樓狙擊支援"],
    "{0}명": ["×{0}", "{0}人", "{0}人", "{0}人"],
    "연사 2배": ["Fire rate ×2", "連射2倍", "射速2倍", "射速2倍"],
    "권총 탄약 +{0}": ["Pistol ammo +{0}", "ハンドガンの弾 +{0}", "手枪子弹 +{0}", "手槍子彈 +{0}"],
    "{0}번 사물함 · 잠김": ["Locker {0} · Locked", "{0}番ロッカー・鍵がかかっている", "{0}号储物柜 · 已上锁", "{0}號置物櫃 · 已上鎖"],
    "{0}번 열쇠": ["Key to locker {0}", "{0}番ロッカーの鍵", "{0}号柜钥匙", "{0}號櫃鑰匙"],
    "화면을 클릭하면 마우스로 둘러봅니다": ["Click to look around with the mouse", "画面をクリックするとマウスで見回せます", "点击画面后用鼠标环顾四周", "點擊畫面後用滑鼠環顧四周"],
    "계속": ["Resume", "つづける", "继续", "繼續"],
    "밀고 있으면 계속 회전": ["Keep turning while held", "押したままで回転", "推住时持续转向", "推住時持續轉向"],
    "바닥 안내선 표시": ["Show floor arrows", "床の矢印を表示", "显示地面箭头", "顯示地面箭頭"],
    "둘러보기 감도": ["Look sensitivity", "視点感度", "视角灵敏度", "視角靈敏度"],
    "처음부터": ["Start over", "最初から", "重新开始", "重新開始"],
    "이동": ["Move", "移動", "移动", "移動"],
    "마우스": ["Mouse", "マウス", "鼠标", "滑鼠"],
    "둘러보기": ["Look around", "視点移動", "转动视角", "轉動視角"],
    "클릭": ["Click", "クリック", "点击", "點擊"],
    "쏘기": ["Fire", "撃つ", "射击", "射擊"],
    "달리기": ["Run", "走る", "奔跑", "奔跑"],
    "재장전": ["Reload", "リロード", "装弹", "裝彈"],
    "R 재장전": ["R · Reload", "Rでリロード", "R 装弹", "R 裝彈"],
    "탄약 없음": ["Out of ammo", "弾切れ", "没有子弹了", "沒有子彈了"],
    "무기 바꾸기": ["Switch weapon", "武器切り替え", "切换武器", "切換武器"],
    "뒤돌기": ["Turn around", "振り向く", "转身", "轉身"],
    "가로로 들면 더 넓게 보입니다": ["Turn your device sideways for a wider view", "横向きにすると広く見渡せます", "横屏可扩大视野", "橫向握持可擴大視野"],
    "왼쪽 엄지 · 이동 (끝까지 밀면 달리기)": ["Left thumb to move. Push all the way to run.", "左手で移動。いっぱいに倒すと走ります", "左手移动，推到底可奔跑", "左手移動，推到底可奔跑"],
    "오른쪽 엄지 · 둘러보기 (끌고 있으면 계속 돌기)": ["Right thumb to look around. Drag and hold to keep turning.", "右手で視点移動。倒すと回り続けます", "右手转动视角，推住不放可持续转动", "右手轉動視角，推住不放可持續轉動"],
    "사람을 톡 누르면 쏘기": ["Tap a person to shoot", "人をタップで射撃", "点人射击", "點人射擊"],
    "버튼 · 쏘기 · 뒤돌기": ["Tap the buttons to fire or turn around", "ボタンで射撃・振り向き", "点按钮可射击或转身", "點按按鈕可射擊或轉身"],
    "불러오는 중": ["Loading", "読み込み中", "加载中", "載入中"],
    "화면을 누르면 문을 엽니다": ["Tap to open the door", "タップしてドアを開ける", "轻触屏幕开门", "輕觸螢幕開門"],
    "클릭하면 문을 엽니다": ["Click to open the door", "クリックしてドアを開ける", "点击开门", "點擊開門"],
    "잠시 뒤에 한 번 더 눌러 주세요": ["Wait a moment, then try again", "少し待ってから、もう一度押してください", "请稍等片刻再按一次", "請稍候再按一次"],
    "Esc를 누르면 이 화면이 나옵니다": ["Press Esc to open this menu", "Escでこの画面を開けます", "按 Esc 打开此菜单", "按 Esc 開啟此選單"],
    "공지사항": ["Notice", "お知らせ", "通知", "公告"],
    "밤 10시 이후": ["After 10 p.m.", "夜10時以降", "晚上10点后", "晚上10點後"],
    "세탁기 사용 금지": ["No laundry", "洗濯機使用禁止", "禁止使用洗衣机", "禁止使用洗衣機"],
    "공용 주방": ["Shared kitchen", "共用キッチン", "公共厨房", "共用廚房"],
    "사용 후 바로": ["After use,", "使用後はすぐに", "使用后请", "使用後請"],
    "정리해 주세요": ["clean up.", "片づけてください", "及时清理", "立即整理"],
    "택배는": ["Parcels", "宅配便は", "请自行", "請自行"],
    "각자 찾아가세요": ["Collect your own.", "各自でお受け取りを", "领取快递", "領取包裹"],
    "복도에서": ["In the hallway,", "廊下での", "请勿在", "請勿在"],
    "통화 자제": ["please avoid", "通話は", "走廊内", "走廊內"],
    "부탁드립니다": ["phone calls.", "お控えください", "打电话", "講電話"],
    "샤워실": ["Showers", "シャワー室", "淋浴间", "淋浴間"],
    "끝방": ["End room", "突き当たりの部屋", "尽头的房间", "盡頭的房間"],
    "요금 안내": ["Admission", "料金案内", "价目表", "價目表"],
    "사우나": ["Sauna", "サウナ", "桑拿", "三溫暖"],
    "찜질방": ["Bathhouse", "チムジルバン", "汗蒸房", "汗蒸房"],
    "9,000원": ["₩9,000", "9,000ウォン", "9,000韩元", "9,000韓元"],
    "13,000원": ["₩13,000", "13,000ウォン", "13,000韩元", "13,000韓元"],
    "야간 (22시~)": ["After 10 p.m.", "夜間（22時〜）", "夜间（22点起）", "夜間（22點起）"],
    "+3,000원": ["+₩3,000", "＋3,000ウォン", "+3,000韩元", "+3,000韓元"],
    "수건 추가": ["Extra towel", "追加タオル", "加毛巾", "加購毛巾"],
    "1,000원": ["₩1,000", "1,000ウォン", "1,000韩元", "1,000韓元"],
    "찜질복 추가": ["Extra spa wear", "追加館内着", "加汗蒸服", "加購汗蒸服"],
    "2,000원": ["₩2,000", "2,000ウォン", "2,000韩元", "2,000韓元"],
    "24시간 영업": ["Open 24 hours", "24時間営業", "24小时营业", "24小時營業"],
    "매점": ["Snack bar", "売店", "小卖部", "小賣部"],
    "식혜": ["Sweet rice drink", "シッケ（甘い米の飲み物）", "甜米露", "甜米露"],
    "맥반석 계란 (2개)": ["Stone-baked eggs (2)", "石焼き卵（2個）", "石烤鸡蛋（2个）", "石烤雞蛋（2顆）"],
    "컵라면": ["Cup noodles", "カップ麺", "杯面", "杯麵"],
    "미역국": ["Seaweed soup", "わかめスープ", "海带汤", "海帶湯"],
    "아이스커피": ["Iced coffee", "アイスコーヒー", "冰咖啡", "冰咖啡"],
    "바나나우유": ["Banana milk", "バナナ牛乳", "香蕉牛奶", "香蕉牛奶"],
    "비상구": ["EXIT", "非常口", "安全出口", "緊急出口"],
    "찜질방 · 사우나": ["Bathhouse · Sauna", "チムジルバン・サウナ", "汗蒸 · 桑拿", "汗蒸 · 三溫暖"],
    "24시간": ["24 hours", "24時間", "24小时", "24小時"],
    "남": ["Men", "男", "男", "男"],
    "여": ["Women", "女", "女", "女"],
    "당기세요": ["Pull", "引く", "拉", "拉"],
    "미세요": ["Push", "押す", "推", "推"],
    "불가마": ["Kiln sauna", "高温サウナ", "火窑房", "火窯房"],
    "황토방": ["Clay room", "黄土の間", "黄土房", "黃土房"],
    "소금방": ["Salt room", "塩の間", "盐疗房", "鹽療房"],
    "얼음방": ["Ice room", "氷の間", "冰房", "冰室"],
    "수면실": ["Sleeping room", "仮眠室", "休息室", "休息室"],
    "목욕탕": ["Baths", "浴場", "浴池", "浴池"],
    "카운터": ["Front desk", "受付", "前台", "櫃檯"],
    "신발장": ["Shoe lockers", "下足箱", "鞋柜", "鞋櫃"],
    "남자 탈의실": ["Men’s changing room", "男性更衣室", "男更衣室", "男更衣室"],
    "정숙": ["Quiet, please", "お静かに", "请保持安静", "請保持安靜"],
    "귀중품은": ["Leave valuables", "貴重品は", "贵重物品", "貴重物品"],
    "카운터에 맡겨 주세요": ["at the front desk", "受付にお預けください", "请交前台保管", "請交櫃檯保管"],
    "수건 반납함": ["Used towels", "使用済みタオル入れ", "毛巾回收处", "毛巾回收處"],
    "안마의자": ["Massage chair", "マッサージチェア", "按摩椅", "按摩椅"],
    "10분 1,000원": ["₩1,000 / 10 min", "10分 1,000ウォン", "10分钟 1,000韩元", "10分鐘 1,000韓元"],
    "로비": ["Lobby", "ロビー", "门厅", "大廳"],
    "탈의실": ["Changing room", "更衣室", "更衣室", "更衣室"],
    "광장": ["Common hall", "広間", "公共大厅", "公共大廳"]
  };
  const supported = ['ko', 'en', 'ja', 'zh-Hans', 'zh-Hant'];
  const storageKey = 'friendhazard.language';
  const valid = value => value === 'auto' || supported.includes(value);
  function match(tag) {
    const [base, ...parts] = String(tag).toLowerCase().replace(/_/g, '-').split('-');
    if (base !== 'zh') return supported.includes(base) ? base : null;
    if (parts.includes('hans')) return 'zh-Hans';
    if (parts.includes('hant')) return 'zh-Hant';
    return parts.some(p => ['tw', 'hk', 'mo'].includes(p)) ? 'zh-Hant' : 'zh-Hans';
  }
  function resolve(choice) {
    if (choice !== 'auto') return choice;
    for (const tag of [...(navigator.languages || []), navigator.language]) {
      const result = match(tag);
      if (result) return result;
    }
    return 'ko';
  }
  const urlChoice = new URL(location.href).searchParams.get('lang');
  let saved;
  try { saved = localStorage.getItem(storageKey); } catch {}
  const choice = valid(urlChoice) ? urlChoice : valid(saved) ? saved : 'auto';
  const language = resolve(choice);
  const index = supported.indexOf(language) - 1;
  document.documentElement.lang = language;
  // 순화버전(window.HG_MILD): 총은 물총, 로켓런처는 물풍선 발사기로 적는다
  const WATER = !window.HG_MILD ? null : {
    ko: [[/저격 지원/, '물총 지원'], [/산탄총/g, '큰 물총'], [/권총/g, '물총'], [/로켓런처/g, '물풍선 발사기'], [/저격총/g, '저격 물총'], [/^관통탄?$/, '물줄기'], [/^(충격탄|파괴)$/, '물벼락'], [/산탄/g, '물보라'], [/^총 내려놓기/, '물총 내려놓기'], [/탄약/g, '물']],
    en: [[/sniper support/, 'water gun support'], [/Shotgun/g, 'Water blaster'], [/shotgun/g, 'water blaster'], [/Pistol/g, 'Water pistol'], [/Rocket launcher/g, 'Water balloon launcher'], [/rocket launcher/g, 'water balloon launcher'], [/^(Piercing rounds|Pierce)$/, 'Water jet'], [/^Impact( rounds)?$/, 'Big splash'], [/Scattershot/, 'Water spray'], [/rifle/g, 'water gun'], [/\bammo\b/g, 'water']],
    ja: [[/狙撃支援/, '水鉄砲支援'], [/ショットガン/g, '大型水鉄砲'], [/ハンドガン/g, '水鉄砲'], [/ロケットランチャー/g, '水風船ランチャー'], [/狙撃銃/g, '狙撃水鉄砲'], [/^貫通弾?$/, '水流'], [/^衝撃弾?$/, '水の塊'], [/散弾/, '水しぶき'], [/銃を置く/, '水鉄砲を置く'], [/弾切れ/, '水切れ'], [/の弾/, 'の水']],
    'zh-Hans': [[/狙击支援/, '水枪支援'], [/霰弹枪/g, '大水枪'], [/手枪/g, '水枪'], [/火箭筒/g, '水球发射器'], [/狙击枪/g, '狙击水枪'], [/^穿透弹?$/, '水柱'], [/^冲击弹?$/, '水炮'], [/霰弹/, '水花'], [/放下枪/, '放下水枪'], [/子弹/g, '水']],
    'zh-Hant': [[/狙擊支援/, '水槍支援'], [/霰彈槍/g, '大水槍'], [/手槍/g, '水槍'], [/火箭筒/g, '水球發射器'], [/狙擊槍/g, '狙擊水槍'], [/^貫穿彈?$/, '水柱'], [/^衝擊彈?$/, '水砲'], [/霰彈/, '水花'], [/放下槍/, '放下水槍'], [/子彈/g, '水']]
  }[language];
  const water = line => WATER ? WATER.reduce((s, [a, b]) => s.replace(a, b), line) : line;
  function t(source, ...args) {
    const line = index < 0 ? source : copy[source]?.[index] ?? source;
    return args.length ? water(line).replace(/\{(\d+)\}/g, (_, n) => String(args[n])) : water(line);
  }
  function setup() {
    for (const el of document.querySelectorAll('[data-fh-copy]')) el.textContent = t(el.dataset.fhCopy);
    for (const el of document.querySelectorAll('[data-fh-aria]')) el.setAttribute('aria-label', t(el.dataset.fhAria));
    for (const el of document.querySelectorAll('[data-fh-tip]')) el.title = t(el.dataset.fhTip);
    const select = document.querySelector('#fh-language');
    select.value = choice;
    select.addEventListener('change', () => {
      const next = select.value, url = new URL(location.href);
      if (!valid(next)) return;
      try {
        if (next === 'auto') localStorage.removeItem(storageKey);
        else localStorage.setItem(storageKey, next);
        url.searchParams.delete('lang');
      } catch { url.searchParams.set('lang', next); }
      // Only the title offers this control. Rebuilding here also redraws the 3D signs.
      if (resolve(next) !== language) location.replace(url.href);
      else if (url.href !== location.href) history.replaceState(history.state, '', url);
    });
  }
  document.title = t(document.title);
  const description = document.querySelector('meta[name="description"]');
  if (description) description.content = t(description.content);
  return { language, t, setup };
})();
