import type { Lang } from '../data/types'

const LINES = {
  helpline: {
    hi: 'सत श्री अकाल, सांझा हेल्पलाइन से हरप्रीत बोल रही हूँ। बताइए, मैं आपकी क्या मदद करूँ?',
    pa: 'ਸਤ ਸ੍ਰੀ ਅਕਾਲ, ਸਾਂਝਾ ਹੈਲਪਲਾਈਨ ਤੋਂ ਹਰਪ੍ਰੀਤ ਬੋਲ ਰਹੀ ਹਾਂ। ਦੱਸੋ, ਮੈਂ ਤੁਹਾਡੀ ਕੀ ਮਦਦ ਕਰਾਂ?',
    en: 'Sat Sri Akal, this is Harpreet from the Saanjha helpline. How can I help you?',
  },
  driverAnswers: {
    hi: 'हाँ जी, सत श्री अकाल। मैं सुबह साढ़े सात बजे तक पहुँच जाऊँगा, बोरियाँ तैयार रखना।',
    pa: 'ਹਾਂ ਜੀ, ਸਤ ਸ੍ਰੀ ਅਕਾਲ। ਮੈਂ ਸਵੇਰੇ ਸਾਢੇ ਸੱਤ ਵਜੇ ਤੱਕ ਪਹੁੰਚ ਜਾਵਾਂਗਾ, ਬੋਰੀਆਂ ਤਿਆਰ ਰੱਖਣਾ।',
    en: "Yes ji, Sat Sri Akal. I'll be there by 7:30 in the morning; please keep the sacks ready.",
  },
  farmerAnswers: {
    hi: 'हाँ जी, सत श्री अकाल। माल तैयार है, आप आ जाइए।',
    pa: 'ਹਾਂ ਜੀ, ਸਤ ਸ੍ਰੀ ਅਕਾਲ। ਮਾਲ ਤਿਆਰ ਹੈ, ਤੁਸੀਂ ਆ ਜਾਓ।',
    en: 'Yes ji, Sat Sri Akal. The goods are ready, please come.',
  },
  driverOnWay: {
    hi: 'हाँ जी, बोलिए, मैं रास्ते में हूँ।',
    pa: 'ਹਾਂ ਜੀ, ਦੱਸੋ, ਮੈਂ ਰਸਤੇ ਵਿੱਚ ਹਾਂ।',
    en: "Yes ji, tell me, I'm on the way.",
  },
}
export type LineKey = keyof typeof LINES
export const line = (k: LineKey, lang: Lang) => LINES[k][lang]
