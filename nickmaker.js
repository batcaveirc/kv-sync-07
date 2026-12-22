'use strict';
// Random nicks, never the same one twice (owner, 2026-12-22: "add random names
// instead of prefilled names so there is never same name coming up").
//
// A first name from a large list, worn in one of many shapes the room's own
// people use (Emma27, emma_27, itsEmma93, emmak27, EmmaRose31, emmaaa24…).
// Every shape carries a number: a bare name is often somebody's registered
// nick, and wearing a registered nick gets a connection renamed or killed.
// Numbers start at 19 and skip 69 — a nick that reads as a minor's age, or as
// an invitation, is the wrong kind of attention.
// Mirrored in Andromeda's utils/nickmaker.py: keep the two in step.

const WESTERN = `Emma Olivia Ava Sophia Mia Amelia Harper Evelyn Abigail Emily Ella Elizabeth
Camila Luna Sofia Avery Mila Aria Scarlett Penelope Layla Chloe Victoria Madison Eleanor Grace
Nora Riley Zoey Hannah Hazel Lily Ellie Violet Lillian Zoe Stella Aurora Natalie Emilia Everly
Leah Aubrey Willow Addison Lucy Audrey Bella Nova Brooklyn Paisley Savannah Claire Skylar Isla
Genesis Naomi Elena Caroline Eliana Anna Maya Valentina Ruby Kennedy Ivy Ariana Aaliyah Cora
Madelyn Alice Kinsley Hailey Gabriella Allison Gianna Serenity Samantha Sarah Autumn Quinn Eva
Piper Sophie Sadie Delilah Josephine Nevaeh Adeline Arya Emery Lydia Clara Vivian Madeline Peyton
Julia Rylee Brielle Reagan Natalia Jade Athena Maria Leilani Everleigh Liliana Melanie Mackenzie
Hadley Raelynn Kaylee Rose Arianna Isabelle Melody Eliza Lyla Katherine Aubree Adalynn Kylie
Faith Mary Margaret Ximena Iris Alexandra Jasmine Charlie Amaya Taylor Isabel Ashley Khloe Ryleigh
Alexa Amara Valeria Andrea Parker Norah Eden Elliana Brianna Emersyn Valerie Anastasia Eloise
Emerson Cecilia Remi Josie Alina Reese Bailey Lucia Adalyn Molly Ayla Sara Daisy London Jordyn
Esther Genevieve Harmony Annabelle Alyssa Ariel Aliyah Londyn Juliana Morgan Summer Juliette Trinity
Callie Sienna Blakely Alaia Kayla Teagan Alaina Brynlee Finley Catalina Sloane Rachel Lilly Ember
Kimberly Juniper Sydney Arabella Gemma Jessica Olive Zara Holly Paige Jenna Megan Lauren Amber
Kelsey Tessa Rebecca Jess Megs Becca Kat Abby Maddie Tori Lexi Liv Bree`.split(/\s+/);

const INDIAN = `Aarohi Aadhya Ananya Anika Anvi Avni Bhavna Charu Chhavi Damini Diya Disha Esha Gauri
Himani Ira Ishita Ishani Jhanvi Juhi Kajal Kavya Khushi Kriti Kritika Lavanya Madhuri Mahira
Mansi Meera Mehak Mira Mitali Myra Naina Nandini Navya Neha Nidhi Nisha Nitya Pallavi Pari Pooja
Prachi Pragya Prisha Radhika Ragini Rashi Rhea Ridhi Rimjhim Ritika Riya Ruhi Saanvi Sakshi Saloni
Sara Sejal Shivani Shreya Shruti Simran Sonal Sonali Suhani Tanvi Tanya Tara Trisha Urvi Vaani
Vandana Vanshika Vidhi Yamini Zoya Aanya Aashi Akshara Amaira Anaya Anushka Aparna Arpita Avantika
Bani Chandni Deepika Devika Ekta Garima Gunjan Ishika Jiya Kashvi Kiara Komal Lata Malini Mahi
Muskan Nayra Nikita Niyati Palak Pihu Preeti Priyanka Rachna Rakhi Rani Roshni Ruchika Rupal Sana
Sanjana Shalini Sharvi Sia Smriti Sneh Sonam Srishti Swati Tamanna Tisha Trupti Vaishnavi Vrinda
Yashvi Zara Inaya Mehr Naaz Rubi Heer Kiran Pavni Ishaani Anahita Ahana Aditi Mrinal`.split(/\s+/);

const MIDDLE_WESTERN = ['Rose', 'Mae', 'Jo', 'Lynn', 'Grace', 'Belle', 'Jade', 'Ann', 'Kay', 'Skye'];
const MIDDLE_INDIAN = ['Rani', 'Devi', 'Kaur', 'Priya', 'Sri', 'Jaan', 'Pari', 'Raj', 'Sona', 'Mehr'];
const LETTERS = 'abcdefghijklmnoprstvwyz';

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();
const low = (s) => s.toLowerCase();

function num(rnd, three) {
    if (three) { let n; do { n = 100 + Math.floor(rnd() * 900); } while (/69/.test(String(n))); return String(n); }
    let n; do { n = 19 + Math.floor(rnd() * 81); } while (n === 69); return String(n);
}

// Each shape: (name, rnd, middles) => nick. All carry digits.
const SHAPES = [
    (n, r) => `${cap(n)}${num(r)}`,
    (n, r) => `${cap(n)}${num(r)}`,
    (n, r) => `${low(n)}_${num(r)}`,
    (n, r) => `${low(n)}${num(r, true)}`,
    (n, r) => `its${cap(n)}${num(r)}`,
    (n, r) => `${low(n)}${LETTERS[Math.floor(r() * LETTERS.length)]}${num(r)}`,
    (n, r, m) => `${cap(n)}${m[Math.floor(r() * m.length)]}${num(r)}`,
    (n, r) => `${low(n)}${low(n).slice(-1).repeat(2)}${num(r)}`,
    (n, r) => `${cap(n)}_${LETTERS[Math.floor(r() * LETTERS.length)].toUpperCase()}${num(r)}`,
    (n, r) => `${low(n)}__${num(r)}`,
    (n, r) => `x${cap(n)}x${num(r)}`,
    (n, r) => `${cap(n)}-${num(r)}`,
];

class NickMaker {
    /**
     * @param {object} o
     * @param {'western'|'indian'} [o.culture]
     * @param {(nick: string) => boolean} [o.avoid]  true = do not use (a regular's name…)
     * @param {number} [o.maxLen]
     * @param {() => number} [o.rnd]
     */
    constructor(o = {}) {
        this.names = o.culture === 'indian' ? INDIAN : WESTERN;
        this.middles = o.culture === 'indian' ? MIDDLE_INDIAN : MIDDLE_WESTERN;
        this.avoid = o.avoid || (() => false);
        this.maxLen = o.maxLen || 30;
        this.rnd = o.rnd || Math.random;
        this.used = new Set();
        this.lastName = '';
    }
    next(exceptNick = '') {
        const except = low(String(exceptNick).replace(/[^a-z]/gi, ''));
        for (let i = 0; i < 200; i += 1) {
            const name = this.names[Math.floor(this.rnd() * this.names.length)];
            if (low(name) === this.lastName || except.startsWith(low(name))) continue;
            const nick = SHAPES[Math.floor(this.rnd() * SHAPES.length)](name, this.rnd, this.middles);
            if (nick.length > this.maxLen || this.used.has(low(nick)) || this.avoid(nick) || this.avoid(name)) continue;
            this.used.add(low(nick));
            this.lastName = low(name);
            return nick;
        }
        return '';
    }
}

module.exports = { NickMaker, WESTERN, INDIAN, SHAPES };
