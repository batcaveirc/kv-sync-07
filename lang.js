'use strict';
// Is a line Hindi / Hinglish? (owner, 2026-12-01: "the english speaking bot still
// giving out hindi voice which dont suit her"). Same word list as Andromeda's
// utils/lang.py, validated both ways on real room lines there (test_lang.py).
const DEVANAGARI = /[\u0900-\u097F]/;
const HINGLISH = new Set(['hai', 'hain', 'hu', 'hoon', 'tha', 'thi', 'tum', 'itni', 'der', 'nahi', 'nhi', 'nahin', 'kya', 'kyu', 'kyun', 'kyon', 'kaise', 'kaisa', 'kaisi', 'kaun', 'kab', 'kahan', 'kidhar', 'yaar', 'yar', 'arre', 'arey', 'acha', 'accha', 'achha', 'theek', 'thik', 'bhai', 'behen', 'didi', 'bhaiya', 'ji', 'haan', 'han', 'haa', 'matlab', 'mera', 'meri', 'mere', 'tera', 'teri', 'tere', 'tumhara', 'tumhari', 'aap', 'apna', 'apni', 'hum', 'humko', 'mujhe', 'mujhko', 'tujhe', 'tumhe', 'tumko', 'usko', 'isko', 'kar', 'karo', 'karna', 'karta', 'karti', 'kare', 'kiya', 'kiye', 'raha', 'rahi', 'rahe', 'gaya', 'gayi', 'gaye', 'aaja', 'aao', 'chal', 'chalo', 'chalte', 'bol', 'bolo', 'bolna', 'bata', 'batao', 'dekh', 'dekho', 'suno', 'sun', 'samjha', 'samjhi', 'pata', 'maine', 'tune', 'humne', 'bahut', 'bohot', 'bhut', 'zyada', 'thoda', 'kuch', 'sab', 'sabko', 'kabhi', 'abhi', 'phir', 'fir', 'wala', 'wali', 'wale', 'bilkul', 'sach', 'jhoot', 'aaj', 'kal', 'parso', 'subah', 'raat', 'din', 'khana', 'pani', 'ghar', 'dost', 'pyaar', 'dil', 'kyunki', 'lekin', 'magar', 'aur', 'toh', 'bhi', 'sirf', 'wahi', 'yahi', 'waha', 'yaha', 'ka', 'ke', 'ko', 'se', 'ne', 'mein', 'mai', 'yeh', 'ye', 'woh', 'wo', 'koi', 'jab', 'tak', 'hota', 'hoti', 'hoga', 'hogi', 'hoge', 'ek', 'maa', 'naam', 'haal', 'hn', 'jaldi', 'jldi', 'idhar', 'udhar', 'jahan', 'kaha', 'wahan', 'yahan', 'uth', 'gya', 'gyi', 'jayega', 'jayegi', 'dega', 'degi', 'karne', 'karke', 'kuchh', 'nai', 'na', 'bas', 'aisa', 'aise', 'aesi', 'waisa', 'kitna', 'kitni', 'pehle', 'baad', 'sath', 'saath', 'liye', 'wajah']);
function isHindi(text) {
    const t = String(text || '');
    if (DEVANAGARI.test(t)) return true;
    const words = t.toLowerCase().match(/[a-z]+/g) || [];
    if (!words.length) return false;
    const hits = words.filter((w) => HINGLISH.has(w)).length;
    return hits >= 2 || (hits >= 1 && words.length <= 4);
}
module.exports = { isHindi };
