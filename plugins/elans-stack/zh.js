/**
 * Traditional -> Simplified for the characters the capture patterns use. One character maps to one character, so an
 * index found in the converted text is the same index in the original, and saved text keeps what the user typed.
 */
const T = '點週後記筆電話鐘鍾個號兩禮過漲於價動變報給讀辦醫書開會買賣幣達時間無漲貴薩狀聲訂內關鏈環請調嗎聯繫費議見問題倉佔擬資';
const S = '点周后记笔电话钟钟个号两礼过涨于价动变报给读办医书开会买卖币达时间无涨贵萨状声订内关链环请调吗联系费议见问题仓占拟资';
const MAP = new Map([...T].map((ch, i) => [ch, [...S][i]]));
export const simp = (text) => String(text).replace(/[\u4e00-\u9fff]/g, (ch) => MAP.get(ch) || ch);
