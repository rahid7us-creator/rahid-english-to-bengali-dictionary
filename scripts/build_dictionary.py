#!/usr/bin/env python3
"""Build the offline Rahid English to Bengali dictionary bundle from two open data sources.

Sources:
  * towfikahmed0/e2b_dictionary (MIT) - full entries with Bengali meanings,
    English definitions, synonyms and antonyms.
  * Tiyasbanerjee / Word-Voyager (CC BY-SA 4.0) - extended English-Bengali glossary.

The script adds a small hand-checked set of essential words, because the
extended glossary has unreliable translations for some short function words.
"""

from __future__ import annotations

import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT / ".cache" / "data"
OUT_FILE = ROOT / "src" / "data" / "dictionary.js"
META_FILE = ROOT / "src" / "data" / "dictionary-meta.json"

BENGALI_RE = re.compile(r"[\u0980-\u09FF]")
WORD_RE = re.compile(r"^[a-z][a-z'-]*$")

# Hand-checked essentials: (Bengali meanings, English definitions, synonyms, antonyms)
CURATED: dict[str, tuple[list[str], list[str], list[str], list[str]]] = {
    # Pronouns and determiners
    "i": (["আমি"], ["The person who is speaking or writing."], [], []),
    "me": (["আমাকে", "আমায়"], ["The objective form of I; the person speaking."], [], []),
    "my": (["আমার"], ["Belonging to or associated with the speaker."], [], []),
    "mine": (["আমার", "আমারটি"], ["Belonging to me; the one or ones belonging to me."], [], []),
    "you": (["তুমি", "আপনি", "তোমরা", "আপনারা"], ["The person or people being spoken to."], [], []),
    "your": (["তোমার", "আপনার", "তোমাদের", "আপনাদের"], ["Belonging to or associated with the person or people being spoken to."], [], []),
    "yours": (["তোমার", "আপনার", "তোমাদের", "আপনাদের"], ["Belonging to you; the one or ones belonging to you."], [], []),
    "he": (["সে", "তিনি"], ["A male person or animal already mentioned."], [], ["she"]),
    "him": (["তাকে", "তাঁকে"], ["The objective form of he."], [], []),
    "his": (["তার", "তাঁর"], ["Belonging to or associated with a male person."], [], []),
    "she": (["সে", "তিনি"], ["A female person or animal already mentioned."], [], ["he"]),
    "her": (["তার", "তাঁর", "তাকে", "তাঁকে"], ["Belonging to or associated with a female person; the objective form of she."], [], []),
    "hers": (["তার", "তাঁর"], ["Belonging to her."], [], []),
    "it": (["এটি", "এটা", "সেটি", "ওটা"], ["Used to refer to a thing, animal, or idea already mentioned."], [], []),
    "its": (["এর", "এটির", "তার"], ["Belonging to or associated with a thing or animal."], [], []),
    "we": (["আমরা"], ["The speaker and one or more other people."], [], []),
    "us": (["আমাদের", "আমাদেরকে"], ["The objective form of we."], [], []),
    "our": (["আমাদের"], ["Belonging to or associated with us."], [], []),
    "ours": (["আমাদের", "আমাদেরটি"], ["Belonging to us."], [], []),
    "they": (["তারা", "তাঁরা"], ["The people, animals, or things already mentioned."], [], []),
    "them": (["তাদের", "তাঁদের", "তাদেরকে"], ["The objective form of they."], [], []),
    "their": (["তাদের", "তাঁদের"], ["Belonging to or associated with them."], [], []),
    "theirs": (["তাদের", "তাঁদের"], ["Belonging to them."], [], []),
    "this": (["এই", "এটি", "এটা"], ["Used to identify a specific person or thing close at hand."], [], []),
    "that": (["সেই", "সেটি", "যে"], ["Used to identify a person or thing at a distance; used to introduce a clause."], [], []),
    "these": (["এই", "এগুলি", "এগুলো"], ["Plural of this."], [], ["those"]),
    "those": (["সেই", "সেগুলি", "সেগুলো"], ["Plural of that."], [], ["these"]),
    "who": (["কে", "যিনি", "যারা"], ["Used to ask about a person or people; the person or people that."], [], []),
    "whom": (["কাকে", "যাকে", "যাদের"], ["The objective form of who."], [], []),
    "whose": (["কার", "যার", "যাদের"], ["Belonging to whom; of which person."], [], []),
    "what": (["কী", "কি", "যা"], ["Used to ask for information; the thing or things that."], [], []),
    "which": (["কোনটি", "কোন", "যা"], ["Used to ask about a choice; the one or ones that."], [], []),
    "when": (["যখন", "কখন"], ["At what time; at the time that."], [], []),
    "where": (["কোথায়", "যেখানে"], ["In or to what place; in the place that."], [], []),
    "why": (["কেন", "কী কারণে"], ["For what reason."], [], []),
    "how": (["কীভাবে", "কেমন"], ["In what way or manner; to what degree."], [], []),
    "here": (["এখানে", "এইস্থানে"], ["In, at, or to this place."], [], ["there"]),
    "there": (["সেখানে", "ওখানে", "সেখানে আছে"], ["In, at, or to that place; used to say that something exists."], [], ["here"]),
    # Articles and be verbs
    "a": (["একটি", "একজন", "এক"], ["Used before a singular countable noun to refer to one thing or person."], [], []),
    "an": (["একটি", "একজন", "এক"], ["The form of a used before a vowel sound."], [], []),
    "the": (["ঐ", "সেই", "নির্দিষ্ট"], ["Used before a noun to refer to a particular person or thing already known."], [], []),
    "be": (["হওয়া", "থাকা"], ["To exist or to have a particular quality; used with adjectives and nouns."], [], []),
    "am": (["হই", "আছি"], ["The first-person singular present form of be."], [], []),
    "is": (["হয়", "আছে"], ["The third-person singular present form of be."], [], []),
    "are": (["হয়", "আছ", "আছেন", "আছে"], ["The present form of be used with plural subjects and with you."], [], []),
    "was": (["ছিল", "হয়েছিল"], ["The first- and third-person singular past form of be."], [], []),
    "were": (["ছিল", "ছিলাম", "ছিলেন"], ["The plural and second-person past form of be."], [], []),
    "been": (["হয়েছে", "ছিল", "হয়ে"], ["The past participle of be."], [], []),
    "being": (["হওয়া", "সত্তা", "অস্তিত্ব"], ["The state of existing; the present participle of be."], [], []),
    "have": (["আছে", "থাকা", "ধারণ করা"], ["To own, hold, or possess something."], [], []),
    "has": (["আছে", "ধারণ করে"], ["The third-person singular present form of have."], [], []),
    "had": (["ছিল", "পেয়েছিল", "রাখত"], ["The past form and past participle of have."], [], []),
    "do": (["করা", "সম্পাদন করা"], ["To perform an action or task."], [], []),
    "does": (["করে", "সম্পাদন করে"], ["The third-person singular present form of do."], [], []),
    "did": (["করেছিল", "করল"], ["The past form of do."], [], []),
    # Modal verbs
    "will": (["হবে", "ভবিষ্যৎ কাল বোঝায়", "ইচ্ছা"], ["Used to talk about the future; to intend or wish."], [], []),
    "would": (["হতো", "করবে (অতীত থেকে ভবিষ্যৎ)", "চাইত"], ["The past form of will; used in polite requests and conditional sentences."], [], []),
    "can": (["পারা", "সক্ষম হওয়া", "কৌটা"], ["To be able to do something; a metal container."], [], []),
    "could": (["পারত", "পারতাম", "পারতেন"], ["The past form of can; used for polite requests and possibility."], [], []),
    "may": (["হতে পারে", "মে মাস", "পারি"], ["Used to express possibility or permission; the fifth month of the year."], [], []),
    "might": (["হতে পারে", "পারত"], ["Used to express a small possibility; the past form of may."], [], []),
    "must": (["অবশ্যই", "উচিত", "আবশ্যক"], ["Used to say that something is necessary or very likely."], [], []),
    "shall": (["হবে", "করব (প্রস্তাব বা ভবিষ্যৎ)"], ["Used with I and we to talk about the future or to make suggestions."], [], []),
    "should": (["উচিত", "করা উচিত"], ["Used to say what is right, advisable, or expected."], [], []),
    # Connectors and common function words
    "not": (["না", "নয়"], ["Used to make a word, phrase, or sentence negative."], [], []),
    "no": (["না", "কোনো নয়", "কোনোটিই নয়"], ["Used to give a negative answer; not any."], [], ["yes"]),
    "yes": (["হ্যাঁ", "সম্মতি"], ["Used to give an affirmative answer."], [], ["no"]),
    "so": (["তাই", "এত", "খুব", "তেমন"], ["For that reason; to such a degree; also."], [], []),
    "up": (["উপরে", "ঊর্ধ্বে", "ওপরে"], ["Towards a higher position or level."], [], ["down"]),
    "down": (["নিচে", "নিম্নে", "নামা"], ["Towards a lower position or level."], [], ["up"]),
    "in": (["মধ্যে", "ভিতরে", "ভেতরে"], ["Inside a place, container, or period of time."], [], ["out"]),
    "on": (["উপরে", "পরে", "সম্পর্কে"], ["Supported by or covering something; used for days and dates."], [], []),
    "at": (["এ", "তে", "স্থানে"], ["Used to show a place, time, or target."], [], []),
    "by": (["দ্বারা", "পাশে", "মাধ্যমে", "এর মধ্যে"], ["Used to show who did something, how, or a deadline."], [], []),
    "for": (["জন্য", "উদ্দেশ্যে", "ধ্যানে"], ["Intended to be given to or used by; because of."], [], []),
    "from": (["থেকে", "হতে"], ["Used to show the place, time, or source where something starts."], [], []),
    "to": (["প্রতি", "দিকে", "কে"], ["Used to show direction, destination, or the person receiving something."], [], []),
    "of": (["এর", "র", "সম্পর্কিত"], ["Used to show belonging, connection, or contents."], [], []),
    "with": (["সঙ্গে", "সহ", "দিয়ে"], ["Accompanied by; having or using something."], [], []),
    "and": (["এবং", "ও", "আর"], ["Used to connect words, phrases, or clauses."], [], []),
    "or": (["অথবা", "বা", "নয়তো"], ["Used to connect alternatives."], [], []),
    "but": (["কিন্তু", "তবে", "অথচ"], ["Used to introduce a contrast or exception."], [], []),
    "if": (["যদি", "যখন"], ["Used to introduce a condition."], [], []),
    "because": (["কারণ", "যেহেতু"], ["For the reason that."], [], []),
    "as": (["যেমন", "হিসেবে", "যখন", "যেহেতু"], ["In the way that; in the role of; because."], [], []),
    "than": (["চেয়ে", "অপেক্ষা"], ["Used to compare two things or people."], [], []),
    "then": (["তারপর", "তখন", "সেই সময়ে"], ["At that time; after that."], [], []),
    "too": (["খুব", "অতিরিক্ত", "ও"], ["To a higher degree than is desirable; also."], [], []),
    "very": (["খুব", "অত্যন্ত", "অতি"], ["In a high degree; extremely."], [], []),
    "just": (["শুধু", "কেবল", "এইমাত্র", "ন্যায্য"], ["Only; a moment ago; fair and right."], [], []),
    "only": (["শুধু", "কেবল", "একমাত্র"], ["No more than; solely."], [], []),
    "also": (["এবং", "ও", "সহ"], ["In addition; too."], [], []),
    "some": (["কিছু", "কয়েকটি", "কিছুটা"], ["An unspecified amount or number."], [], []),
    "any": (["যেকোনো", "কোনো", "কিছু"], ["One or some of a thing, no matter which."], [], []),
    "all": (["সব", "সমস্ত", "সকল"], ["The whole quantity or extent of."], [], []),
    "both": (["উভয়", "দুইজনই", "দুটোই"], ["The two together."], [], []),
    "each": (["প্রত্যেকে", "প্রতিটি", "প্রত্যেক"], ["Every one of two or more considered separately."], [], []),
    "every": (["প্রতিটি", "প্রত্যেক", "সব"], ["Each one without exception."], [], []),
    "many": (["অনেক", "বহু"], ["A large number of."], [], ["few"]),
    "much": (["অনেক", "বেশি", "প্রচুর"], ["A large amount of."], [], ["little"]),
    "more": (["আরও", "বেশি", "অধিক"], ["A greater amount or number."], [], ["less"]),
    "most": (["সর্বাধিক", "অধিকাংশ", "সবচেয়ে বেশি"], ["The greatest amount or number."], [], []),
    "little": (["ছোট", "সামান্য", "অল্প"], ["Small in size or amount."], [], ["big", "much"]),
    "few": (["কয়েকটি", "অল্প", "কয়েক"], ["A small number of."], [], ["many"]),
    "other": (["অন্য", "অপর", "আরেকটি"], ["Different from the one already mentioned."], [], []),
    "another": (["অন্য", "আরেকটি", "আর একজন"], ["One more; a different one."], [], []),
    "such": (["এমন", "এই ধরনের", "তেমন"], ["Of the type already mentioned; so great."], [], []),
    "own": (["নিজের", "মালিক হওয়া", "স্বীকার করা"], ["Belonging to oneself; to possess."], [], []),
    "same": (["একই", "সমান", "একই রকম"], ["Identical; not different."], [], []),
    "please": (["দয়া করে", "অনুগ্রহ করে", "সন্তুষ্ট করা"], ["Used to make a polite request; to give pleasure."], [], []),
    "sorry": (["দুঃখিত", "ক্ষমাপ্রার্থী", "দুঃখজনক"], ["Feeling regret or sympathy; used to apologize."], [], []),
    "thank": (["ধন্যবাদ দেওয়া", "কৃতজ্ঞতা জানানো"], ["To express gratitude to someone."], [], []),
    "thanks": (["ধন্যবাদ", "কৃতজ্ঞতা"], ["An expression of gratitude."], [], []),
    "welcome": (["স্বাগতম", "স্বাগত জানানো"], ["Used to greet someone arriving; gladly received."], [], []),
    "goodbye": (["বিদায়", "আলবিদা"], ["Used when leaving or ending a conversation."], [], []),
    # Everyday nouns and verbs that the base source lacks
    "cat": (["বিড়াল", "বিড়ালি"], ["A small domesticated carnivorous mammal, often kept as a pet."], ["feline", "kitty", "tomcat"], []),
    "dog": (["কুকুর", "শ্বান"], ["A domesticated carnivorous mammal kept as a pet or for work."], ["hound", "canine", "pup"], []),
    "eat": (["খাওয়া", "ভোজন করা"], ["To take food into the body through the mouth."], ["consume", "devour", "dine"], ["fast", "starve"]),
    "ate": (["খেয়েছিল", "খেলেন"], ["The past form of eat."], [], []),
    "tea": (["চা", "চা পাতা"], ["A hot drink made by infusing dried tea leaves in boiling water."], [], []),
    "sea": (["সমুদ্র", "সাগর"], ["A large body of salt water that is partly enclosed by land."], ["ocean"], []),
    "sky": (["আকাশ", "গগন"], ["The region of the atmosphere and outer space seen from the earth."], ["heavens", "firmament"], []),
    "bed": (["বিছানা", "শয্যা", "খাট"], ["A piece of furniture for sleeping on."], ["cot", "berth"], []),
    "man": (["পুরুষ", "মানুষ", "লোক"], ["An adult male human being; a person."], ["male", "gentleman", "person"], ["woman"]),
    "men": (["পুরুষেরা", "লোকজন"], ["Plural of man."], [], ["women"]),
    "women": (["মহিলারা", "নারীরা"], ["Plural of woman."], [], ["men"]),
    "children": (["শিশুরা", "বাচ্চারা", "সন্তানরা"], ["Plural of child."], [], ["adults"]),
    "day": (["দিন", "দিবস"], ["A period of twenty-four hours; the time between sunrise and sunset."], ["daytime"], ["night"]),
    "sad": (["দুঃখী", "বিষণ্ণ", "উদাস"], ["Feeling or showing sorrow; unhappy."], ["unhappy", "sorrowful", "gloomy"], ["happy", "joyful"]),
    "bad": (["খারাপ", "মন্দ", "অশুভ"], ["Of poor quality or a low standard; unpleasant or harmful."], ["poor", "evil", "harmful"], ["good", "excellent"]),
    "big": (["বড়", "বিশাল", "প্রকাণ্ড"], ["Of considerable size, extent, or intensity."], ["large", "huge", "great"], ["small", "little"]),
    "hot": (["গরম", "উষ্ণ", "ঝাল"], ["Having a high temperature; feeling or producing heat."], ["warm", "heated", "spicy"], ["cold", "cool"]),
    "new": (["নতুন", "নবীন", "নূতন"], ["Made, discovered, or starting recently; not existing before."], ["fresh", "recent", "novel"], ["old", "ancient"]),
    "old": (["পুরনো", "পুরাতন", "বৃদ্ধ", "প্রাচীন"], ["Having lived or existed for a long time; not new."], ["aged", "ancient", "elderly"], ["new", "young"]),
    "try": (["চেষ্টা করা", "পরীক্ষা করা"], ["To make an attempt or effort to do something."], ["attempt", "endeavour", "test"], []),
    "sat": (["বসেছিল", "উপবিষ্ট ছিল"], ["The past form of sit."], [], []),
    "met": (["দেখা হয়েছিল", "সাক্ষাৎ করেছিল"], ["The past form and past participle of meet."], [], []),
    "top": (["শীর্ষ", "উপর", "সর্বোচ্চ"], ["The highest point, rank, or part of something."], ["summit", "peak", "best"], ["bottom"]),
    "ok": (["ঠিক আছে", "ঠিক", "সম্মতি"], ["Used to agree to something or to say that something is fine."], ["okay", "fine"], []),
    "okay": (["ঠিক আছে", "ঠিক", "সম্মতি"], ["Used to agree to something or to say that something is fine."], ["ok", "fine"], []),
}


# Lead with the most natural meaning for a few everyday words. This only
# reorders/replaces the Bengali gloss list; definitions and relations stay intact.
OVERRIDE_BN: dict[str, list[str]] = {
    "love": ["ভালবাসা", "প্রেম", "স্নেহ", "আনন্দের কাজ"],
    "home": ["বাড়ি", "আবাস", "বাসস্থান"],
    "heart": ["হৃদয়", "হৃৎপিণ্ড", "মন"],
    "memory": ["স্মৃতি", "স্মৃতিশক্তি"],
    "truth": ["সত্য", "সত্যতা"],
    "harmony": ["সম্প্রীতি", "সাদৃশ্য"],
    "breeze": ["মৃদু বাতাস", "বাতাস"],
    "smile": ["হাসি", "মুচকি হাসি"],
    "journey": ["যাত্রা", "ভ্রমণ"],
    "wonder": ["আশ্চর্য", "বিস্ময়"],
    "kindness": ["দয়া", "কৃপা", "সদয়তা"],
    "wisdom": ["প্রজ্ঞা", "বিজ্ঞতা"],
    "hello": ["হ্যালো", "ওহে", "নমস্কার"],
}


def clean_list(values) -> list[str]:
    seen: set[str] = set()
    result: list[str] = []
    for value in values or []:
        if not isinstance(value, str):
            continue
        text = " ".join(value.split())
        key = text.casefold()
        if text and key not in seen:
            seen.add(key)
            result.append(text)
    return result


def main() -> None:
    e2b = json.loads((DATA_DIR / "e2b.json").read_text(encoding="utf-8"))
    kaggle = json.loads((DATA_DIR / "kaggle" / "All_Eng_to_Bng.json").read_text(encoding="utf-8"))

    full: dict[str, list] = {}
    for item in e2b:
        word = item.get("en", "").strip()
        key = word.lower()
        if not word or key in full or not WORD_RE.match(key):
            continue
        bn = clean_list(item.get("bn"))
        if not bn:
            continue
        full[key] = [
            word,
            bn,
            clean_list(item.get("def")),
            clean_list(item.get("syn")),
            clean_list(item.get("ant")),
        ]

    for key, meanings in OVERRIDE_BN.items():
        if key in full:
            full[key][1] = meanings

    curated_added = 0
    curated_skipped: list[str] = []
    for key, (bn, definitions, synonyms, antonyms) in CURATED.items():
        if key in full:
            curated_skipped.append(key)
            continue
        if not bn or not all(BENGALI_RE.search(text) for text in bn):
            raise ValueError(f"Curated entry has a non-Bengali meaning: {key}")
        full[key] = [key, bn, definitions, synonyms, antonyms, 1]
        curated_added += 1

    ext: dict[str, str] = {}
    skipped_short = 0
    skipped_bad = 0
    for raw_key, raw_value in kaggle.items():
        key = raw_key.strip().lower()
        if len(key) < 3:
            skipped_short += 1
            continue
        if key in full or key in ext or not WORD_RE.match(key):
            continue
        if not isinstance(raw_value, str):
            continue
        value = " ".join(raw_value.split())
        if not value or len(value) > 120 or not BENGALI_RE.search(value):
            skipped_bad += 1
            continue
        # Turn semicolon-separated senses into a clean bullet separator.
        value = " ; ".join(part.strip() for part in value.split(";") if part.strip())
        ext[key] = value

    full_sorted = [full[key] for key in sorted(full)]
    ext_sorted = {key: ext[key] for key in sorted(ext)}
    total = len(full_sorted) + len(ext_sorted)
    meta = {
        "name": "Rahid English to Bengali dictionary",
        "version": "2.1.0",
        "total": total,
        "full": len(full_sorted),
        "extended": len(ext_sorted),
        "curated": curated_added,
        "sources": [
            {
                "name": "e2b_dictionary",
                "author": "Towfik Ahmed Razin",
                "url": "https://github.com/towfikahmed0/e2b_dictionary",
                "license": "MIT",
                "role": "Full entries: Bengali meanings, English definitions, synonyms and antonyms",
            },
            {
                "name": "Word Voyager English–Bengali glossary",
                "author": "Tiyas Banerjee",
                "url": "https://www.kaggle.com/datasets/tiyasb/over-315k-english-words-with-bengali-meaning",
                "license": "CC BY-SA 4.0",
                "role": "Extended English–Bengali word list",
            },
            {
                "name": "Hand-checked essentials",
                "author": "Rahid",
                "url": "",
                "license": "MIT",
                "role": "Accurate meanings for common short words and function words",
            },
        ],
    }

    payload = {"full": full_sorted, "ext": ext_sorted, "meta": meta}
    OUT_FILE.parent.mkdir(parents=True, exist_ok=True)
    OUT_FILE.write_text(
        "window.RAHID_DATA=" + json.dumps(payload, ensure_ascii=False, separators=(",", ":")) + ";\n",
        encoding="utf-8",
    )
    META_FILE.write_text(json.dumps(meta, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    print(f"Full entries: {len(full_sorted)} (curated added: {curated_added})")
    print(f"Extended entries: {len(ext_sorted)} (skipped short: {skipped_short}, invalid: {skipped_bad})")
    print(f"Total words: {total}")
    print(f"Curated words already in base source (skipped): {', '.join(curated_skipped)}")
    print(f"Bundle: {OUT_FILE} ({OUT_FILE.stat().st_size / 1024 / 1024:.2f} MiB)")


if __name__ == "__main__":
    main()
