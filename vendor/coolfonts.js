// Unicode "fonts": each style swaps plain letters for look-alike Unicode characters,
// so the styled text survives copy/paste and works on almost any website.
// A font changes the letters; an optional effect decorates every character on top.
var CoolFonts = (() => {
  // Most math-style fonts are contiguous runs of A–Z, a–z and 0–9 in Unicode. A few
  // letters were encoded earlier elsewhere, leaving holes in the run; `extra` fills those.
  function runs(upper, lower, digits, extra = {}) {
    return ch => {
      if (extra[ch] != null) return extra[ch];
      const c = ch.codePointAt(0);
      if (upper != null && c >= 65 && c <= 90) return String.fromCodePoint(upper + c - 65);
      if (lower != null && c >= 97 && c <= 122) return String.fromCodePoint(lower + c - 97);
      if (digits != null && c >= 48 && c <= 57) return String.fromCodePoint(digits + c - 48);
      return ch;
    };
  }

  // Look-alike alphabets: 26 space-separated replacements for a–z (and A–Z).
  function letters(lower, upper = lower, extra = {}) {
    const lo = lower.split(' '), up = upper.split(' ');
    return ch => {
      if (extra[ch] != null) return extra[ch];
      const c = ch.codePointAt(0);
      if (c >= 97 && c <= 122) return lo[c - 97];
      if (c >= 65 && c <= 90) return up[c - 65];
      return ch;
    };
  }

  // Alternates between fonts, or with `random` picks a different-looking one per letter.
  // The "random" pick is a hash of the position, so the same text always looks the same.
  function mix(ids, random = false) {
    const choose = i => (Math.imul(i + 7, 2654435761) >>> 16) % ids.length;
    return (ch, i) => {
      let k = random ? choose(i) : i % ids.length;
      if (random && i > 0 && k === choose(i - 1)) k = (k + 1) % ids.length;
      return fontsById[ids[k]].map(ch, i);
    };
  }

  const digitsFrom = list => Object.fromEntries(list.split(' ').map((d, i) => [String(i), d]));

  const FONTS = [
    // Classic
    { id: 'normal', group: 'Classic', name: 'Normal', map: ch => ch },
    { id: 'boldScript', group: 'Classic', name: 'Fancy Script', map: runs(0x1D4D0, 0x1D4EA) },
    { id: 'script', group: 'Classic', name: 'Script', map: runs(0x1D49C, 0x1D4B6, null, {
      B: 'ℬ', E: 'ℰ', F: 'ℱ', H: 'ℋ', I: 'ℐ', L: 'ℒ', M: 'ℳ', R: 'ℛ', e: 'ℯ', g: 'ℊ', o: 'ℴ' }) },
    { id: 'bold', group: 'Classic', name: 'Bold', map: runs(0x1D400, 0x1D41A, 0x1D7CE) },
    { id: 'italic', group: 'Classic', name: 'Italic', map: runs(0x1D434, 0x1D44E, null, { h: 'ℎ' }) },
    { id: 'boldItalic', group: 'Classic', name: 'Bold Italic', map: runs(0x1D468, 0x1D482) },
    { id: 'gothic', group: 'Classic', name: 'Gothic', map: runs(0x1D504, 0x1D51E, null, {
      C: 'ℭ', H: 'ℌ', I: 'ℑ', R: 'ℜ', Z: 'ℨ' }) },
    { id: 'boldGothic', group: 'Classic', name: 'Bold Gothic', map: runs(0x1D56C, 0x1D586) },
    { id: 'outline', group: 'Classic', name: 'Outline', map: runs(0x1D538, 0x1D552, 0x1D7D8, {
      C: 'ℂ', H: 'ℍ', N: 'ℕ', P: 'ℙ', Q: 'ℚ', R: 'ℝ', Z: 'ℤ' }) },
    { id: 'sans', group: 'Classic', name: 'Sans', map: runs(0x1D5A0, 0x1D5BA, 0x1D7E2) },
    { id: 'sansBold', group: 'Classic', name: 'Sans Bold', map: runs(0x1D5D4, 0x1D5EE, 0x1D7EC) },
    { id: 'sansItalic', group: 'Classic', name: 'Sans Italic', map: runs(0x1D608, 0x1D622) },
    { id: 'sansBoldItalic', group: 'Classic', name: 'Sans Bold Italic', map: runs(0x1D63C, 0x1D656) },
    { id: 'mono', group: 'Classic', name: 'Typewriter', map: runs(0x1D670, 0x1D68A, 0x1D7F6) },
    { id: 'smallCaps', group: 'Classic', name: 'Small Caps', map: letters(
      'ᴀ ʙ ᴄ ᴅ ᴇ ꜰ ɢ ʜ ɪ ᴊ ᴋ ʟ ᴍ ɴ ᴏ ᴘ ǫ ʀ ꜱ ᴛ ᴜ ᴠ ᴡ x ʏ ᴢ',
      'A B C D E F G H I J K L M N O P Q R S T U V W X Y Z') },
    { id: 'wide', group: 'Classic', name: 'Wide', map: ch => {
      const c = ch.codePointAt(0);
      if (c === 32) return '　';
      return c > 32 && c < 127 ? String.fromCodePoint(c + 0xFEE0) : ch;
    } },
    { id: 'tiny', group: 'Classic', name: 'Tiny', map: letters(
      'ᵃ ᵇ ᶜ ᵈ ᵉ ᶠ ᵍ ʰ ⁱ ʲ ᵏ ˡ ᵐ ⁿ ᵒ ᵖ ᑫ ʳ ˢ ᵗ ᵘ ᵛ ʷ ˣ ʸ ᶻ',
      'ᴬ ᴮ ᶜ ᴰ ᴱ ᶠ ᴳ ᴴ ᴵ ᴶ ᴷ ᴸ ᴹ ᴺ ᴼ ᴾ Q ᴿ ˢ ᵀ ᵁ ⱽ ᵂ ˣ ʸ ᶻ',
      { ...digitsFrom('⁰ ¹ ² ³ ⁴ ⁵ ⁶ ⁷ ⁸ ⁹'), '+': '⁺', '-': '⁻', '=': '⁼', '(': '⁽', ')': '⁾' }) },
    { id: 'subscript', group: 'Classic', name: 'Subscript', map: letters(
      'ₐ b c d ₑ f g ₕ ᵢ ⱼ ₖ ₗ ₘ ₙ ₒ ₚ q ᵣ ₛ ₜ ᵤ ᵥ w ₓ y z',
      'ₐ B C D ₑ F G ₕ ᵢ ⱼ ₖ ₗ ₘ ₙ ₒ ₚ Q ᵣ ₛ ₜ ᵤ ᵥ W ₓ Y Z',
      { ...digitsFrom('₀ ₁ ₂ ₃ ₄ ₅ ₆ ₇ ₈ ₉'), '+': '₊', '-': '₋', '=': '₌', '(': '₍', ')': '₎' }) },
    { id: 'greekItalic', group: 'Classic', name: 'Greek Italic', map: letters(
      '𝛥 𝐵 𝐶 𝐷 𝛯 𝐹 𝐺 𝛨 𝛪 𝐽 𝛫 𝐿 𝛭 𝛮 𝛩 𝛲 𝑄 𝑅 𝑆 𝑇 𝑈 𝛻 𝑊 𝛸 𝑌 𝛧') },
    { id: 'greekSansBold', group: 'Classic', name: 'Greek Sans Bold', map: letters(
      '𝞓 𝞑 𝘾 𝘿 𝞢 𝙁 𝙂 𝞖 𝞘 𝙅 𝞙 𝙇 𝞛 𝞜 𝞗 𝞠 𝙌 𝞒 𝙎 𝙏 𝙐 𝝯 𝙒 𝞦 𝙔 𝙕',
      undefined,
      digitsFrom('𝟬 𝟭 𝟮 𝟯 𝟰 𝟱 𝟲 𝟳 𝟴 𝟵')) },
    { id: 'greekBold', group: 'Classic', name: 'Greek Bold', map: letters(
      '𝚫 𝚩 𝐂 𝐃 𝚵 𝐅 𝐆 𝚮 𝚰 𝐉 𝐊 𝐋 𝚳 𝚴 𝚯 𝚸 𝐐 𝚪 𝐒 𝚻 𝐔 𝛁 𝐖 𝚾 𝐘 𝚭') },
    { id: 'allSmallCaps', group: 'Classic', name: 'All Small Caps', map: letters(
      'ᴀ ʙ ᴄ ᴅ ᴇ ꜰ ɢ ʜ ɪ ᴊ ᴋ ʟ ᴍ ɴ ᴏ ᴘ Q ʀ ꜱ ᴛ ᴜ ᴠ ᴡ x ʏ ᴢ') },

    // Bubbles & boxes
    { id: 'bubbles', group: 'Bubbles & boxes', name: 'Bubbles', map: runs(0x24B6, 0x24D0, null,
      digitsFrom('⓪ ① ② ③ ④ ⑤ ⑥ ⑦ ⑧ ⑨')) },
    { id: 'darkBubbles', group: 'Bubbles & boxes', name: 'Dark Bubbles', map: runs(0x1F150, 0x1F150, null,
      digitsFrom('⓿ ❶ ❷ ❸ ❹ ❺ ❻ ❼ ❽ ❾')) },
    { id: 'squares', group: 'Bubbles & boxes', name: 'Squares', map: runs(0x1F130, 0x1F130) },
    { id: 'darkSquares', group: 'Bubbles & boxes', name: 'Dark Squares', map: runs(0x1F170, 0x1F170) },
    { id: 'parens', group: 'Bubbles & boxes', name: 'Parentheses', map: runs(0x1F110, 0x249C, null,
      { 1: '⑴', 2: '⑵', 3: '⑶', 4: '⑷', 5: '⑸', 6: '⑹', 7: '⑺', 8: '⑻', 9: '⑼' }) },
    // Flag letters join into country flags when touching, so each gets a zero-width space.
    { id: 'flags', group: 'Bubbles & boxes', name: 'Flag Letters', map: ch => {
      const out = runs(0x1F1E6, 0x1F1E6)(ch);
      return out === ch ? ch : out + '​';
    } },

    // Look-alike alphabets
    { id: 'wiggly', group: 'Look-alike', name: 'Wiggly', map: letters(
      'ค ๒ ς ๔ є Ŧ ﻮ ђ เ ן к ɭ ๓ ภ ๏ ק ợ г ร Շ ย ש ฬ א ץ չ') },
    { id: 'curly', group: 'Look-alike', name: 'Curly', map: letters(
      'α Ⴆ ƈ ԃ ҽ ϝ ɠ ԋ ι ʝ ƙ ʅ ɱ ɳ σ ρ ϙ ɾ ʂ ƚ υ ʋ ɯ x ყ ȥ') },
    { id: 'magic', group: 'Look-alike', name: 'Magic', map: letters(
      'ǟ ɮ ƈ ɖ ɛ ʄ ɢ ɦ ɨ ʝ ӄ ʟ ʍ ռ օ ք զ ʀ ֆ ȶ ʊ ʋ ա Ӽ ʏ ʐ') },
    { id: 'bent', group: 'Look-alike', name: 'Bent', map: letters(
      'ą ҍ ç ժ ҽ ƒ ց հ í ʝ ҟ Ӏ ʍ ղ օ ք զ ɾ ʂ է մ ѵ ա × վ Հ') },
    { id: 'sorcerer', group: 'Look-alike', name: 'Sorcerer', map: letters(
      'ค ც ८ ძ ૯ Բ ૭ Һ ɿ ʆ қ Ն ɱ Ո ૦ ƿ ҩ Ր ς ੮ υ ϑ ω ૪ ע ઽ') },
    { id: 'tribal', group: 'Look-alike', name: 'Tribal', map: letters(
      'Ꮧ Ᏸ ፈ Ꮄ Ꮛ Ꭶ Ꮆ Ꮒ Ꭵ Ꮰ Ꮶ Ꮭ Ꮇ Ꮑ Ꭷ Ꭾ Ꭴ Ꮢ Ꮥ Ꮦ Ꮼ Ꮙ Ꮗ ጀ Ꭹ ፚ') },
    { id: 'mystic', group: 'Look-alike', name: 'Mystic', map: letters(
      'ꍏ ꌃ ꏳ ꀷ ꏂ ꎇ ꁅ ꀍ ꀤ ꒻ ꀘ ꒒ ꎭ ꈤ ꂦ ᖘ ꆰ ꋪ ꌚ ꓄ ꀎ ꒦ ꅐ ꉧ ꌩ ꁴ') },
    { id: 'ninja', group: 'Look-alike', name: 'Ninja', map: letters(
      '卂 乃 匚 ᗪ 乇 千 Ꮆ 卄 丨 ﾌ Ҝ ㄥ 爪 几 ㄖ 卩 Ɋ 尺 丂 ㄒ ㄩ ᐯ 山 乂 ㄚ 乙') },
    { id: 'kanji', group: 'Look-alike', name: 'Kanji', map: letters(
      'ﾑ 乃 ᄃ り モ ｷ ム ん ﾉ ﾌ ズ ﾚ ﾶ 刀 の ｱ ゐ 尺 丂 ｲ ひ √ W ﾒ ﾘ 乙') },
    { id: 'russian', group: 'Look-alike', name: 'Russian', map: letters(
      'а ъ с ↁ э f Б Ђ і ј к l м и о р q ѓ ѕ т ц v ш х Ў z',
      'Д Б Ҁ ↁ Є F Б Н І Ј Ќ L М И Ф Р Q Я Ѕ Г Ц V Щ Ж Ч Z') },
    { id: 'greek', group: 'Look-alike', name: 'Greek', map: letters(
      'Λ B ᄃ D Σ F G Ή I J K ᄂ M П Ө P Q Я Ƨ Ƭ Ц V Щ X Y Z') },
    { id: 'rad', group: 'Look-alike', name: 'Rad', map: letters(
      'α в ¢ ∂ є ƒ g н ι נ к ℓ м η σ ρ q я ѕ т υ ν ω χ у z') },
    { id: 'money', group: 'Look-alike', name: 'Money', map: letters(
      '₳ ฿ ₵ Đ Ɇ ₣ ₲ Ⱨ ł J ₭ Ⱡ ₥ ₦ Ø ₱ Q Ɽ ₴ ₮ Ʉ V ₩ Ӿ Ɏ Ⱬ') },
    { id: 'ancient', group: 'Look-alike', name: 'Ancient', map: letters(
      'ል ጌ ር ዕ ቿ ቻ ኗ ዘ ጎ ጋ ጕ ረ ጠ ክ ዐ የ ዒ ዪ ነ ፕ ሁ ሀ ሠ ሸ ሃ ጊ') },
    { id: 'comic', group: 'Look-alike', name: 'Comic', map: letters(
      'ᗩ ᗷ ᑕ ᗪ E ᖴ G ᕼ I ᒍ K ᒪ ᗰ ᑎ O ᑭ ᑫ ᖇ ᔕ T ᑌ ᐯ ᗯ ᙭ Y ᘔ') },
    { id: 'fairy', group: 'Look-alike', name: 'Fairy', map: letters(
      'ᗩ ᗷ ᑢ ᕲ ᘿ ᖴ ᘜ ᕼ ᓰ ᒚ ᖽᐸ ᒪ ᘻ ᘉ ᓍ ᕵ ᕴ ᖇ S ᖶ ᑘ ᐺ ᘺ ᙭ ᖻ ᗱ') },
    { id: 'metal', group: 'Look-alike', name: 'Metal', map: letters(
      'ä ḅ ċ ḋ ë ḟ ġ ḧ ï j ḳ ḷ ṁ ṅ ö ṗ q ṛ ṡ ẗ ü ṿ ẅ ẍ ÿ ż',
      'Ä Ḅ Ċ Ḋ Ë Ḟ Ġ Ḧ Ï J Ḳ Ḷ Ṁ Ṅ Ö Ṗ Q Ṛ Ṡ Ṫ Ü Ṿ Ẅ Ẍ Ÿ Ż') },
    { id: 'stroke', group: 'Look-alike', name: 'Stroke', map: letters(
      'ⱥ ƀ ȼ đ ɇ f ǥ ħ ɨ ɉ ꝁ ł m n ø ᵽ ꝗ ɍ s ŧ ᵾ v w x ɏ ƶ',
      'Ⱥ Ƀ Ȼ Đ Ɇ F Ǥ Ħ Ɨ Ɉ Ꝁ Ł M N Ø Ᵽ Ꝗ Ɍ S Ŧ ᵾ V W X Ɏ Ƶ') },
    { id: 'accents', group: 'Look-alike', name: 'Accents', map: letters(
      'á b ć d é f ǵ h í j ḱ ĺ ḿ ń ő ṕ q ŕ ś t ú v ẃ x ӳ ź',
      'Á B Ć D É F Ǵ H Í J Ḱ Ĺ Ḿ Ń Ő Ṕ Q Ŕ Ś T Ú V Ẃ X Ӳ Ź') },
    { id: 'leet', group: 'Look-alike', name: 'Leet', map: letters(
      '4 8 c d 3 f 6 h 1 j k l m n 0 p q r 5 7 u v w x y 2') },
    { id: 'cyrillic', group: 'Look-alike', name: 'Cyrillic', map: letters(
      'а б c д ё f g н ї j к г ѫ п ѳ p ф я $ т ц ѵ щ ж ч з',
      'А Б C Д Є F G H Ї J К Г Ѫ Й Ѳ P Ф Я $ T Ц Ѵ Ш Ж Ч З') },
    { id: 'leetExtreme', group: 'Look-alike', name: 'Leet Extreme', map: letters(
      '@ 8 ( |) 3 /= 6 # ! _| |< |_ /V\\ /\\/ 0 |* Q ? 5 7 (_) \\/ vv >< Y 2') },
    { id: 'fable', group: 'Look-alike', name: 'Fable', map: letters(
      'ą ც ƈ ɖ ɛ ʄ ɠ ɧ ı ʝ ƙ Ɩ ɱ ŋ ơ ℘ զ ཞ ʂ ɬ ų ۷ ῳ ҳ ყ ʑ') },
    { id: 'swirls', group: 'Look-alike', name: 'Swirls', map: letters(
      'ค ๖ ¢ ໓ ē f ງ h i ว k l ๓ ຖ ໐ p ๑ r Ş t น ง ຟ x ฯ ຊ') },
    { id: 'accent', group: 'Look-alike', name: 'Fancy Symbols', map: letters(
      'å ß ¢ Ð ê £ g h ï j k l m ñ ð þ q r § † µ v w x ¥ z',
      'Ä ß Ç Ð È £ G H Ì J K L M ñ Ö þ Q R § † Ú V W X ¥ Z') },
    { id: 'symbolic', group: 'Look-alike', name: 'Symbolic', map: letters(
      'ą ҍ ç ժ ҽ ƒ ց հ ì ʝ ҟ Ӏ ʍ ղ օ ք զ ɾ ʂ է մ ѵ ա × վ Հ',
      'Ⱥ β ↻ Ꭰ Ɛ Ƒ Ɠ Ƕ į ل Ҡ Ꝉ Ɱ ហ ට φ Ҩ འ Ϛ Ͳ Ա Ỽ చ ჯ Ӌ ɀ',
      digitsFrom('⊘ 𝟙 ϩ Ӡ ५ Ƽ Ϭ 7 𝟠 ९')) },
    { id: 'andalusia', group: 'Look-alike', name: 'Andalusia', map: letters(
      'ꪖ ᥇ ᥴ ᦔ ꫀ ᠻ ᧁ ꫝ 𝓲 𝓳 𝘬 ꪶ ꪑ ꪀ ꪮ ρ 𝘲 𝘳 𝘴 𝓽 ꪊ ꪜ ᭙ ᥊ ꪗ ɀ') },
    { id: 'wingdings', group: 'Look-alike', name: 'Wingdings', map: letters(
      '♋︎ ♌︎ ♍︎ ♎︎ ♏︎ ♐︎ ♑︎ ♒︎ ♓︎ 🙰 🙵 ●︎ ❍︎ ■︎ □︎ ◻︎ ❑︎ ❒︎ ⬧︎ ⧫︎ ◆︎ ❖︎ ⬥︎ ⌧︎ ⍓︎ ⌘︎',
      '✌︎ 👌︎ 👍︎ 👎︎ ☜︎ ☞︎ ☝︎ ☟︎ ✋︎ ☺︎ 😐︎ ☹︎ 💣︎ ☠︎ ⚐︎ 🏱︎ ✈︎ ☼︎ 💧︎ ❄︎ 🕆︎ ✞︎ 🕈︎ ✠︎ ✡︎ ☪︎',
      digitsFrom('📁︎ 📂︎ 📄︎ 🗏︎ 🗐︎ 🗄︎ ⌛︎ 🖮︎ 🖰︎ 🖲︎')) },
    { id: 'sparrow', group: 'Look-alike', name: 'Sparrow', map: letters(
      'Δ β C D Σ Ғ G H I J Ҝ L M Π Ω P Q R S T U ∇ Ш X Ψ Z') },
    { id: 'native', group: 'Look-alike', name: 'Native', map: letters(
      'ᗩ ᗷ ᑕ ᗞ ᗴ ᖴ Ꮐ ᕼ Ꮖ ᒍ Ꮶ し ᗰ ᑎ ᝪ ᑭ ᑫ ᖇ ᔑ Ꭲ ᑌ ᐯ ᗯ ᙭ Ꭹ Ꮓ') },

    // Mix & match: switch fonts letter by letter. `i` counts characters typed so far.
    { id: 'ransom', group: 'Mix & match', name: 'Ransom Note', map: mix(
      ['bold', 'italic', 'boldScript', 'gothic', 'outline', 'mono', 'sansBold', 'bubbles', 'darkSquares', 'boldGothic'], true) },
    { id: 'mocking', group: 'Mix & match', name: 'Mocking', map: (ch, i) => (i % 2 ? ch.toUpperCase() : ch.toLowerCase()) },
    { id: 'bubbleMix', group: 'Mix & match', name: 'Bubble Mix', map: mix(['bubbles', 'darkBubbles']) },
    { id: 'boxMix', group: 'Mix & match', name: 'Box Mix', map: mix(['squares', 'darkSquares']) },
    { id: 'bubbleBox', group: 'Mix & match', name: 'Bubble & Box', map: mix(['darkBubbles', 'squares']) },
    { id: 'boldItalicMix', group: 'Mix & match', name: 'Bold & Italic', map: mix(['bold', 'italic']) },
    { id: 'fancyMix', group: 'Mix & match', name: 'Fancy Mix', map: mix(['boldScript', 'boldGothic']) },
    { id: 'shapesMix', group: 'Mix & match', name: 'Shapes Mix', map: mix(['bubbles', 'darkSquares', 'darkBubbles', 'squares']) },
    { id: 'serifMix', group: 'Mix & match', name: 'Serif Mix', map: mix(['bold', 'italic', 'boldItalic']) },
    { id: 'alienRansom', group: 'Mix & match', name: 'Alien Ransom', map: mix(
      ['wiggly', 'curly', 'magic', 'tribal', 'ninja', 'andalusia', 'fable', 'sorcerer', 'mystic'], true) },
    { id: 'randomCase', group: 'Mix & match', name: 'RaNDoM CaSE',
      map: (ch, i) => ((Math.imul(i + 3, 2654435761) >>> 15) % 2 ? ch.toUpperCase() : ch.toLowerCase()) },

    // Flipped: these also run right-to-left, so the typing cursor stays in front.
    { id: 'upsideDown', group: 'Flipped', name: 'Upside Down', reverse: true, map: letters(
      'ɐ q ɔ p ǝ ɟ ƃ ɥ ᴉ ɾ ʞ l ɯ u o d b ɹ s ʇ n ʌ ʍ x ʎ z',
      '∀ ᗺ Ɔ ᗡ Ǝ Ⅎ ⅁ H I ſ ʞ ˥ W N O Ԁ Ό ᴚ S ⊥ ∩ Λ M X ⅄ Z',
      { ...digitsFrom('0 Ɩ ᄅ Ɛ ㄣ ϛ 9 ㄥ 8 6'), '.': '˙', ',': "'", "'": ',', '"': '„', '!': '¡', '?': '¿',
        '(': ')', ')': '(', '[': ']', ']': '[', '{': '}', '}': '{', '<': '>', '>': '<', '_': '‾', '&': '⅋' }) },
    { id: 'mirror', group: 'Flipped', name: 'Mirror', reverse: true, map: letters(
      'ɒ d ɔ b ɘ ʇ ϱ ʜ i į ʞ l m n o q p ɿ ƨ ƚ u v w x γ z',
      'A ᙠ Ɔ ᗡ Ǝ ᖷ Ꭾ H I Ⴑ ᐴ ⅃ M И O ꟼ Ϙ Я Ƨ T U V W X Y Z',
      { 3: 'Ɛ', '?': '⸮', '(': ')', ')': '(', '[': ']', ']': '[', '{': '}', '}': '{', '<': '>', '>': '<' }) },
  ];

  // Effects get the font's output for one character plus the original character.
  const mark = marks => (out, ch) => (/\s/.test(ch) ? out : out + marks);
  const after = sym => (out, ch) => (/\s/.test(ch) ? out : out + sym);
  const wrap = (open, close) => (out, ch) => (/\s/.test(ch) ? out : open + out + close);

  const ABOVE = [0x030D, 0x030E, 0x0304, 0x0305, 0x033F, 0x0311, 0x0306, 0x0310, 0x0352, 0x0357, 0x0351,
    0x0307, 0x0308, 0x030A, 0x0342, 0x0343, 0x0344, 0x034A, 0x034B, 0x034C, 0x0303, 0x0302, 0x030C,
    0x0350, 0x0300, 0x0301, 0x030B, 0x030F, 0x0312, 0x0313, 0x0314, 0x033D, 0x0309, 0x0363, 0x0364,
    0x0365, 0x0366, 0x0367, 0x0368, 0x0369, 0x036A, 0x036B, 0x036C, 0x036D, 0x036E, 0x036F, 0x033E,
    0x035B, 0x0346, 0x031A];
  const BELOW = [0x0316, 0x0317, 0x0318, 0x0319, 0x031C, 0x031D, 0x031E, 0x031F, 0x0320, 0x0324, 0x0325,
    0x0326, 0x0329, 0x032A, 0x032B, 0x032C, 0x032D, 0x032E, 0x032F, 0x0330, 0x0331, 0x0339, 0x033A,
    0x033B, 0x033C, 0x0345, 0x0347, 0x0348, 0x0349, 0x034D, 0x034E, 0x0353, 0x0354, 0x0355, 0x0356,
    0x0359, 0x035A, 0x0323];
  const MIDDLE = [0x0315, 0x031B, 0x0340, 0x0341, 0x0358, 0x0321, 0x0322, 0x0327, 0x0328, 0x0334,
    0x0335, 0x0336, 0x034F, 0x035C, 0x035D, 0x035E, 0x035F, 0x0360, 0x0362, 0x0338, 0x0337, 0x0361];
  const pick = (list, min, max) => {
    let s = '';
    for (let n = min + Math.floor(Math.random() * (max - min + 1)); n > 0; n--) {
      s += String.fromCodePoint(list[Math.floor(Math.random() * list.length)]);
    }
    return s;
  };
  const glitch = (up, mid, down) => (out, ch) =>
    (/\s/.test(ch) ? out : out + pick(ABOVE, ...up) + pick(MIDDLE, ...mid) + pick(BELOW, ...down));

  const EFFECTS = [
    { id: 'none', group: 'Lines', name: 'None', apply: out => out },
    // Lines through, under and over each letter
    { id: 'strike', group: 'Lines', name: 'Strikethrough', apply: mark('̶') },
    { id: 'slash', group: 'Lines', name: 'Slashed', apply: mark('̸') },
    { id: 'lightSlash', group: 'Lines', name: 'Light Slash', apply: mark('̷') },
    { id: 'wavyStrike', group: 'Lines', name: 'Wavy Strike', apply: mark('̴') },
    { id: 'underline', group: 'Lines', name: 'Underline', apply: mark('̲') },
    { id: 'doubleUnderline', group: 'Lines', name: 'Double Underline', apply: mark('̳') },
    { id: 'overline', group: 'Lines', name: 'Overline', apply: mark('̅') },
    { id: 'bars', group: 'Lines', name: 'Top & Bottom', apply: mark('̲̅') },
    { id: 'crossedOut', group: 'Lines', name: 'Crossed Out', apply: mark('̶̲') },
    { id: 'tildeBelow', group: 'Lines', name: 'Wavy Underline', apply: mark('̰') },
    // Little marks above or below
    { id: 'dots', group: 'Marks', name: 'Dots Below', apply: mark('̤') },
    { id: 'dotsAbove', group: 'Marks', name: 'Dots Above', apply: mark('̈') },
    { id: 'stinky', group: 'Marks', name: 'Stinky', apply: mark('̾') },
    { id: 'birds', group: 'Marks', name: 'Birds', apply: mark('̼') },
    { id: 'arrows', group: 'Marks', name: 'Arrows', apply: mark('͎') },
    { id: 'exes', group: 'Marks', name: 'Exes', apply: mark('͓̽') },
    { id: 'asterisks', group: 'Marks', name: 'Asterisks', apply: mark('͙') },
    { id: 'infinity', group: 'Marks', name: 'Infinity', apply: mark('͚') },
    { id: 'zigzag', group: 'Marks', name: 'Zigzag', apply: mark('͛') },
    { id: 'rings', group: 'Marks', name: 'Rings', apply: mark('̥') },
    { id: 'smiles', group: 'Marks', name: 'Smiles', apply: mark('̮') },
    { id: 'bridges', group: 'Marks', name: 'Bridges', apply: mark('͆') },
    { id: 'tildes', group: 'Marks', name: 'Tildes', apply: mark('̃') },
    { id: 'hats', group: 'Marks', name: 'Hats', apply: mark('̂') },
    { id: 'framed', group: 'Marks', name: 'Framed', apply: mark('⃞') },
    // Glitchy, random marks
    { id: 'glitch', group: 'Glitch', name: 'Glitch', apply: glitch([1, 1], [0, 0], [1, 1]) },
    { id: 'zalgo', group: 'Glitch', name: 'Zalgo', apply: glitch([2, 5], [0, 1], [2, 5]) },
    { id: 'melting', group: 'Glitch', name: 'Melting', apply: glitch([0, 0], [0, 0], [2, 4]) },
    { id: 'rising', group: 'Glitch', name: 'Rising', apply: glitch([2, 4], [0, 0], [0, 0]) },
    { id: 'cursed', group: 'Glitch', name: 'Cursed', apply: glitch([4, 8], [1, 2], [4, 8]) },
    // Brackets around each letter
    { id: 'thickBrackets', group: 'Brackets', name: 'Thick Brackets', sample: 'Thick', apply: wrap('【', '】') },
    { id: 'cornerBrackets', group: 'Brackets', name: 'Corner Brackets', sample: 'Edge', apply: wrap('『', '』') },
    { id: 'doubleBrackets', group: 'Brackets', name: 'Double Brackets', sample: 'Double', apply: wrap('⟦', '⟧') },
    { id: 'squareBrackets', group: 'Brackets', name: 'Square Brackets', sample: 'Square', apply: wrap('[', ']') },
    { id: 'angles', group: 'Brackets', name: 'Angles', sample: 'Angle', apply: wrap('⟨', '⟩') },
    // A little symbol after every letter
    { id: 'hearts', group: 'Sprinkles', name: 'Hearts', apply: after('♥') },
    { id: 'stars', group: 'Sprinkles', name: 'Stars', apply: after('★') },
    { id: 'sparkles', group: 'Sprinkles', name: 'Sparkles', apply: after('✧') },
    { id: 'flowers', group: 'Sprinkles', name: 'Flowers', apply: after('✿') },
    { id: 'music', group: 'Sprinkles', name: 'Music', apply: after('♪') },
    { id: 'moons', group: 'Sprinkles', name: 'Moons', apply: after('☾') },
    { id: 'snow', group: 'Sprinkles', name: 'Snow', apply: after('❄') },
    { id: 'bullets', group: 'Sprinkles', name: 'Bullets', apply: after('•') },
    { id: 'waves', group: 'Sprinkles', name: 'Waves', apply: after('~') },
    { id: 'fire', group: 'Sprinkles', name: 'Fire', sample: 'Fire', apply: after('🔥') },
    { id: 'crowns', group: 'Sprinkles', name: 'Crowns', sample: 'King', apply: after('👑') },
    { id: 'blossoms', group: 'Sprinkles', name: 'Blossoms', sample: 'Bloom', apply: after('🌸') },
    { id: 'butterflies', group: 'Sprinkles', name: 'Butterflies', sample: 'Fly', apply: after('🦋') },
    { id: 'skulls', group: 'Sprinkles', name: 'Skulls', sample: 'Dead', apply: after('💀') },
    { id: 'lightning', group: 'Sprinkles', name: 'Lightning', sample: 'Zap', apply: after('⚡') },
    { id: 'pinkHearts', group: 'Sprinkles', name: 'Pink Hearts', sample: 'Pink', apply: after('💖') },
    // Spacing tricks
    { id: 'spaced', group: 'Spacing', name: 'Spaced', apply: (out, ch) => (/\s/.test(ch) ? out + out : out + ' ') },
    { id: 'clap', group: 'Spacing', name: 'Clap', sample: 'Clap it up', apply: (out, ch) => (ch === ' ' ? ' 👏 ' : out) },
    { id: 'sparkleSpace', group: 'Spacing', name: 'Sparkle Spaces', sample: 'So very shiny',
      apply: (out, ch) => (ch === ' ' ? ' ✨ ' : out) },
    { id: 'heartSpace', group: 'Spacing', name: 'Heart Spaces', sample: 'Love you lots',
      apply: (out, ch) => (ch === ' ' ? ' ❤️ ' : out) },
  ];

  const COMBOS = [
    { id: 'dreamy', name: 'Dreamy', font: 'boldScript', effect: 'sparkles' },
    { id: 'lovey', name: 'Lovey', font: 'script', effect: 'hearts' },
    { id: 'haunted', name: 'Haunted', font: 'boldGothic', effect: 'zalgo' },
    { id: 'hacker', name: 'Hacker', font: 'mono', effect: 'glitch' },
    { id: 'cancelled', name: 'Cancelled', font: 'bold', effect: 'strike' },
    { id: 'royal', name: 'Royal', font: 'outline', effect: 'stars' },
    { id: 'vibes', name: 'Vibes', font: 'wide', effect: 'sparkles' },
    { id: 'bubbly', name: 'Bubbly', font: 'bubbles', effect: 'hearts' },
    { id: 'boss', name: 'Boss', font: 'sansBold', effect: 'doubleUnderline' },
    { id: 'classy', name: 'Classy', font: 'italic', effect: 'underline' },
    { id: 'shy', name: 'Shy', font: 'tiny', effect: 'hearts' },
    { id: 'chaos', name: 'Chaos', font: 'ransom', effect: 'glitch' },
    { id: 'dizzy', name: 'Dizzy', font: 'upsideDown', effect: 'sparkles' },
    { id: 'rebel', name: 'Rebel', font: 'darkSquares', effect: 'slash' },
    { id: 'mockingClap', name: 'Mocking Clap', font: 'mocking', effect: 'clap' },
    { id: 'rich', name: 'Rich', font: 'money', effect: 'sparkles' },
    { id: 'wizard', name: 'Wizard', font: 'sorcerer', effect: 'stars' },
    { id: 'stinkyCute', name: 'Stinky Cute', font: 'smallCaps', effect: 'stinky' },
    { id: 'blossom', name: 'Blossom', font: 'script', effect: 'blossoms' },
    { id: 'lit', name: 'Lit', font: 'bold', effect: 'fire' },
    { id: 'spooky', name: 'Spooky', font: 'gothic', effect: 'skulls' },
    { id: 'queen', name: 'Queen', font: 'boldScript', effect: 'crowns' },
    { id: 'melody', name: 'Melody', font: 'italic', effect: 'music' },
    { id: 'frozen', name: 'Frozen', font: 'outline', effect: 'snow' },
    { id: 'butterfly', name: 'Butterfly', font: 'andalusia', effect: 'butterflies' },
    { id: 'arcade', name: 'Arcade', font: 'mono', effect: 'thickBrackets' },
    { id: 'anime', name: 'Anime', font: 'kanji', effect: 'cornerBrackets' },
    { id: 'witchy', name: 'Witchy', font: 'boldGothic', effect: 'moons' },
    { id: 'storm', name: 'Storm', font: 'sansBold', effect: 'lightning' },
    { id: 'meltdown', name: 'Meltdown', font: 'boldScript', effect: 'melting' },
    { id: 'cursedRunes', name: 'Cursed', font: 'ancient', effect: 'cursed' },
    { id: 'sweetheart', name: 'Sweetheart', font: 'fable', effect: 'pinkHearts' },
    { id: 'fairyTale', name: 'Fairy Tale', font: 'swirls', effect: 'sparkles' },
    { id: 'sparkleTalk', name: 'Sparkle Talk', font: 'sans', effect: 'sparkleSpace' },
  ];

  const DEFAULT_FONT = 'boldScript';
  const fontsById = Object.fromEntries(FONTS.map(f => [f.id, f]));
  const effectsById = Object.fromEntries(EFFECTS.map(e => [e.id, e]));
  const getFont = id => fontsById[id] || fontsById[DEFAULT_FONT];
  const getEffect = id => effectsById[id] || EFFECTS[0];

  // `offset` is how many characters came before `text`, for the fonts that alternate.
  function transform(text, fontId, effectId = 'none', offset = 0) {
    const font = getFont(fontId), effect = getEffect(effectId);
    // Combining marks already in the text are left alone so nothing gets doubled.
    const units = Array.from(text, (ch, i) =>
      (/\p{M}/u.test(ch) ? ch : effect.apply(font.map(ch, offset + i), ch)));
    if (font.reverse) units.reverse();
    return units.join('');
  }

  function label(fontId, effectId) {
    const effect = getEffect(effectId);
    return getFont(fontId).name + (effect.id === 'none' ? '' : ` + ${effect.name}`);
  }

  return { FONTS, EFFECTS, COMBOS, DEFAULT_FONT, getFont, getEffect, transform, label };
})();

// Added for the bots: export the same object the extension uses.
if (typeof module !== "undefined") module.exports = CoolFonts;
