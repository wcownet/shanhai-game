// 純本地遊戲資料庫：日後要新增山川、異獸、道具、配方或出身，直接在此新增項目即可
const DB = {
  Areas: [
    {
      id: "A01",
      name: "招搖之山",
      region: "南山經・南山之首",
      chapter: "《山海經・南山經》",
      original_text: "南山之首曰鵲山。其首曰招搖之山，臨于西海之上，多桂，多金玉。",
      modern_note: "臨近西海，盛產桂樹與金玉，並有著名的祝餘草與迷榖木，是新手初入南山的起點。",
      req_item_id: "",
      max_survey: 100
    },
    {
      id: "A02",
      name: "堂庭之山",
      region: "南山經・南山之首",
      chapter: "《山海經・南山經》",
      original_text: "又東三百里，曰堂庭之山，多棪木，多白猿，多水玉，多黃金。",
      modern_note: "山中多棪木與白猿，水玉（水晶）與黃金資源豐富。",
      req_item_id: "",
      max_survey: 100
    },
    {
      id: "A03",
      name: "杻陽之山",
      region: "南山經・南山之首",
      chapter: "《山海經・南山經》",
      original_text: "又東三百七十里，曰杻陽之山，其陽多赤金，其陰多白金。",
      modern_note: "向陽面多赤金（銅），背陰面多白金（銀），並棲息著鹿蜀。",
      req_item_id: "",
      max_survey: 100
    },
    {
      id: "A04",
      name: "青丘之山",
      region: "南山經・南山之首",
      chapter: "《山海經・南山經》",
      original_text: "又東三百里，曰青丘之山，其陽多玉，其陰多青雘。",
      modern_note: "傳說中九尾狐的棲息地。山林霧氣繚繞，需佩帶「迷榖佩」方能不迷失方向。",
      req_item_id: "I05",
      max_survey: 100
    }
  ],
  Monsters: [
    {
      id: "M01",
      name: "狌狌",
      area_id: "A01",
      element: "木",
      chapter: "《山海經・南山經》",
      original_text: "有獸焉，其狀如禺而白耳，伏行人走，其名曰狌狌，食之善走。",
      modern_note: "外觀如猿猴而白耳，既能趴著走也能直立行走，相傳食其肉可使人健步如飛。",
      hp: 45,
      atk: 8,
      drop_item: "I01",
      catch_rate: 0.45,
      talent_desc: "探索時體力消耗略減"
    },
    {
      id: "M02",
      name: "鹿蜀",
      area_id: "A03",
      element: "土",
      chapter: "《山海經・南山經》",
      original_text: "有獸焉，其狀如馬而白首，其文如虎而赤尾，其音如謠，其名曰鹿蜀，佩之宜子孫。",
      modern_note: "形似馬而白頭，身上有虎紋與紅尾，叫聲宛如歌謠。",
      hp: 60,
      atk: 11,
      drop_item: "I03",
      catch_rate: 0.35,
      talent_desc: "氏族交易時聲望微幅提升"
    },
    {
      id: "M03",
      name: "九尾狐",
      area_id: "A04",
      element: "火",
      chapter: "《山海經・南山經》",
      original_text: "有獸焉，其狀如狐而九尾，其音如嬰兒，能食人，食者不蠱。",
      modern_note: "青丘之山的標誌性異獸，叫聲像嬰兒哭泣。",
      hp: 95,
      atk: 16,
      drop_item: "I04",
      catch_rate: 0.2,
      talent_desc: "採集奇花異草額外機率 +10%"
    }
  ],
  Items: [
    {
      id: "I01",
      name: "祝餘草",
      type: "素材",
      chapter: "《山海經・南山經》",
      original_text: "有草焉，其狀如韭而青華，其名曰祝餘，食之不飢。",
      modern_note: "外型像韭菜、開青色花朵的奇草，可製成祝餘糕。",
      effect_type: "none",
      effect_val: 0
    },
    {
      id: "I02",
      name: "迷榖枝",
      type: "素材",
      chapter: "《山海經・南山經》",
      original_text: "有木焉，其狀如穀而黑理，其華四照，其名曰迷榖，佩之不迷。",
      modern_note: "花朵光芒四射的奇木，可用來製作防止迷路的「迷榖佩」。",
      effect_type: "none",
      effect_val: 0
    },
    {
      id: "I03",
      name: "白猿毛羽",
      type: "素材",
      chapter: "《山海經・南山經》",
      original_text: "堂庭之山，多白猿。",
      modern_note: "來自堂庭山與南山諸獸的珍貴皮毛，氏族貿易搶手貨。",
      effect_type: "none",
      effect_val: 0
    },
    {
      id: "I04",
      name: "青丘玉石",
      type: "素材",
      chapter: "《山海經・南山經》",
      original_text: "其陽多玉，其陰多青雘。",
      modern_note: "溫潤靈玉，是氏族交易與洞府升級的重要材料。",
      effect_type: "none",
      effect_val: 0
    },
    {
      id: "I05",
      name: "迷榖佩",
      type: "佩",
      chapter: "《山海經・南山經》",
      original_text: "佩之不迷。",
      modern_note: "常駐佩飾。解鎖進入迷霧深重的「青丘之山」。",
      effect_type: "unlock_area",
      effect_val: "A04"
    },
    {
      id: "I06",
      name: "祝餘糕",
      type: "食",
      chapter: "《山海經・南山經》",
      original_text: "食之不飢。",
      modern_note: "食用後恢復 30 點體力與 20 點氣血。",
      effect_type: "restore_stamina",
      effect_val: 30
    },
    {
      id: "I09",
      name: "桂枝",
      type: "素材",
      chapter: "《山海經・南山經》",
      original_text: "招搖之山，多桂，多金玉。",
      modern_note: "招搖山特產，常用於煉製膳食與藥丸。",
      effect_type: "none",
      effect_val: 0
    },
    {
      id: "I10",
      name: "束靈繩",
      type: "道具",
      chapter: "自訂玩法",
      original_text: "以靈麻編織，可暫時束縛異獸靈識。",
      modern_note: "戰鬥中投擲可嘗試捕獲異獸成為契靈。",
      effect_type: "catch",
      effect_val: 1
    },
    {
      id: "I11",
      name: "南山殘卷",
      type: "殘卷",
      chapter: "《山海經・南山經》",
      original_text: "青丘之山，有獸焉，其狀如狐而九尾。",
      modern_note: "記載著青丘異獸線索的竹簡。",
      effect_type: "scroll",
      effect_val: "S01"
    }
  ],
  Recipes: [
    {
      id: "R01",
      output_item_id: "I06",
      req_items: "I01:2,I09:1",
      req_furnace_lv: 1,
      desc: "以祝餘草搭配桂枝蒸製而成，食之不飢，恢復體力 30 與氣血 20。"
    },
    {
      id: "R02",
      output_item_id: "I05",
      req_items: "I02:2,I09:1",
      req_furnace_lv: 1,
      desc: "雕琢迷榖枝而成，佩之不迷，可進入青丘之山。"
    },
    {
      id: "R03",
      output_item_id: "I10",
      req_items: "I01:1,I03:1",
      req_furnace_lv: 1,
      desc: "編織束靈繩，用於捕獲異獸。"
    }
  ],
  Tribes: [
    {
      id: "T01",
      name: "君子國使者",
      area_id: "A01",
      want_items: "I09:2",
      offer_items: "I10:1",
      rep_rewards: 15
    },
    {
      id: "T02",
      name: "羽民國商旅",
      area_id: "A02",
      want_items: "I03:1",
      offer_items: "I02:1",
      rep_rewards: 20
    },
    {
      id: "T03",
      name: "青丘隱士",
      area_id: "A04",
      want_items: "I06:1",
      offer_items: "I04:1",
      rep_rewards: 25
    }
  ],
  Scrolls: [
    {
      id: "S01",
      title: "青丘之狐",
      chapter: "《山海經・南山經》",
      clue_text: "欲探九尾狐蹤跡，須先佩帶「迷榖佩」，並親赴「青丘之山」測繪。",
      target_area: "A04",
      req_item_id: "I05",
      reward_id: "I04"
    }
  ],
  Cave_Upgrades: [
    {
      facility: "藥圃",
      level: 2,
      cost_items: "I01:3,I09:2",
      effect_desc: "每次探索後自動收成祝餘草機率提升。"
    },
    {
      facility: "煉丹爐",
      level: 2,
      cost_items: "I03:2,I04:1",
      effect_desc: "提升煉製高階食／佩道具的效率。"
    },
    {
      facility: "藏書閣",
      level: 2,
      cost_items: "I09:3,I04:1",
      effect_desc: "體力上限 +20。"
    }
  ],
  Origins: [
    {
      id: "O01",
      name: "採藥人",
      desc: "熟識百草藥性，長於山野採集與煉製丹膳。",
      start_items: "I01:4,I09:2,I10:1",
      bonus_type: "gather_bonus",
      bonus_val: 0.25,
      bonus_desc: "採集奇花異草時額外獲得素材機率 +25%",
      default_element: "木"
    },
    {
      id: "O02",
      name: "博物學者",
      desc: "通讀上古竹簡，善於辨識地理與考據殘卷。",
      start_items: "I01:2,I10:2,I11:1",
      bonus_type: "survey_bonus",
      bonus_val: 5,
      bonus_desc: "每次深入探索額外獲得 +5% 測繪度",
      default_element: "水"
    },
    {
      id: "O03",
      name: "行腳商賈",
      desc: "往來四方國度，長於以物易物與累積聲望。",
      start_items: "I01:2,I03:1,I04:1,I10:1",
      bonus_type: "rep_bonus",
      bonus_val: 5,
      bonus_desc: "氏族交易獲得聲望額外 +5",
      default_element: "土"
    },
    {
      id: "O04",
      name: "馭獸山民",
      desc: "居於群山深處，諳習異獸習性與契合之術。",
      start_items: "I01:2,I02:1,I10:4",
      bonus_type: "catch_bonus",
      bonus_val: 0.10,
      bonus_desc: "投擲束靈繩捕獲異獸成功率 +10%",
      default_element: "火"
    }
  ]
};