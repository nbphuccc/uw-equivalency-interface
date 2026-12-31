"""Translate an English equivalencies SQLite database or CSV into Vietnamese."""

import argparse
import csv
import re
import sqlite3
from contextlib import closing
from functools import cache
from pathlib import Path
from tempfile import NamedTemporaryFile

TRANSLATIONS = {
    'North and Central campuses': 'Cơ sở North và Central',
    'South campuses': 'Cơ sở South',
    '[Central]': '[Cơ sở Central]',
    'Central, North, and South campuses': 'Cơ sở Central, North và South',
    'North and South campuses only': 'Chỉ tại cơ sở North và South',
    'Central and South campuses': 'Cơ sở Central và South',
    'North and South campuses': 'Cơ sở North và South',
    'South and North': 'Cơ sở South và North',
    'Central campus': 'Cơ sở Central',
    'North campuses': 'Cơ sở North',
    'North campus': 'Cơ sở North',
    'South campus': 'Cơ sở South',
    'combined entry for Central campus': 'mục gộp của cơ sở Central',
    'combined entry for North campus': 'mục gộp của cơ sở North',
    'combined entry above': 'mục gộp phía trên',
    'combined entry below': 'mục gộp phía dưới',
    'at Central campus': 'tại cơ sở Central',
    'at North campus': 'tại cơ sở North',
    'at South campus': 'tại cơ sở South',
    'above': 'phía trên',
    'below': 'phía dưới',
    'combined entries of': 'các mục gộp của',
    'combined entry of': 'mục gộp của',
    'combined entries': 'các mục gộp',
    'combined entry': 'mục gộp',
    'combinedentry': 'mục gộp',
    'entry above': 'mục phía trên',
    'see also preceding': 'xem thêm mục trước đó',
    'see also': 'xem thêm',
    'see now': 'xem',
    'was the same as': 'trước đây giống với',
    'was same as': 'trước đây giống với',
    'now same as': 'hiện giống với',
    'same as': 'giống với',
    'series is formerly': 'chuỗi môn trước đây là',
    'series same as': 'chuỗi môn giống với',
    'for series': 'cho cả chuỗi môn',
    'or combination': 'hoặc kết hợp',
    'no max.': 'không giới hạn',
    'no max': 'không giới hạn',
    'max.': 'tối đa',
    'max': 'tối đa',
    'formerly': 'trước đây là',
    'previously': 'trước đây là',
    'was': 'trước đây là',
    'each': 'mỗi môn',
    'entry': 'mục',
    'see': 'xem',
    'var.': 'thay đổi',
    'and': 'và',
    'or': 'hoặc',
}
TRANSLATIONS['see also previous combined entry of'] = 'xem thêm mục gộp trước đó của'

# Case-sensitive lowercase phrases; campus names allow observed capitalization.
patterns = []
for phrase in sorted(TRANSLATIONS, key=len, reverse=True):
    pattern = re.escape(phrase)
    if 'campus' in phrase:
        pattern = '(?i:' + pattern + ')'
    patterns.append(pattern)
# Permit known missing spaces before uppercase course codes.
COURSE_PHRASES = re.compile(r'(?<![A-Za-z])(?:' + '|'.join(patterns) + r')(?![a-z])')
LOOKUP = {k.lower(): v for k, v in TRANSLATIONS.items()}


COURSE_REF = r"(?:§\s*)?[A-Z][A-Z&-]*\s*(?:§\s*)?\d{1,3}[A-Z]?(?:-[A-Z])?"
COURSE_NUMBER = r"\d{1,3}[A-Z]?(?:-[A-Z])?"
COURSE_REFS = rf"{COURSE_REF}(?:(?:\s*,\s*|\s+and\s+|\s+or\s+|\s*/\s*)(?:{COURSE_REF}|{COURSE_NUMBER}))*"
COMBINED_REFERENCE = re.compile(
    rf"(?<![A-Za-z])(see also|see now|see)\s+({COURSE_REFS})\s+combined\s*(entry|entries)\b(?:\s+(for (?:Central|North|South) campus|above|below))?"
)


def reorder_combined_reference(match):
    action, courses, entry, qualifier = match.groups()
    if qualifier and qualifier.startswith("for "):
        qualifier = "at " + qualifier[4:]
    return f"{action} combined {entry} of {courses}" + (f" {qualifier}" if qualifier else "")


@cache
def translate_course(text):
    original = text
    text = re.sub(
        rf"\bsee also previous ({COURSE_REF}(?:-\d{{1,3}})?) combined entry\b",
        r"see also previous combined entry of \1",
        text,
    )
    text = COMBINED_REFERENCE.sub(reorder_combined_reference, text)
    matches = list(COURSE_PHRASES.finditer(text))
    # Remove recognized phrases for validation only, never from output.
    remaining = COURSE_PHRASES.sub(' ', text)
    # Uppercase course codes, digits, and punctuation require no translation.
    # Any remaining lowercase or non-ASCII letter is flagged.
    remaining = re.sub(r"\b([A-Z][A-Z&-]*\s+\d{1,3})\s+[a-z]-[a-z]\b", r"\1", remaining)
    unknown = ''.join(c for c in remaining if c.isalpha() and not ('A' <= c <= 'Z'))
    if unknown:
        return '', 'flagged'
    if not matches:
        return original, 'unchanged'
    def replace(match):
        value = LOOKUP[match.group().lower()]
        if match.end() < len(text) and text[match.end()].isupper():
            value += ' '
        if match.start() and text[match.start()-1] == ')':
            value = ' ' + value
        return value
    return COURSE_PHRASES.sub(replace, text), 'translated'


# Rules operate on English only; translated spans are never processed again.
RULES = []
def rule(pattern, replacement):
    RULES.append((pattern, replacement))

def phrase(source, target):
    rule(r'(?<![A-Za-z])' + re.escape(source).replace(r'\ ', r'\s+') + r'(?![A-Za-z])', target)

N = r'\d+(?:\.\d+)?'
R = rf'{N}(?:\s*-\s*{N})?'
REF = r'[A-Z][A-Z& -]*?\s+\d[A-Z0-9.]*'
rule(r'\bif (Pierce College|Clark|HCC|SCCD|TCC|LCC|BCC|CenC)[’\']s\s+([A-Z0-9&§., /-]+?(?:\s+(?:and|or)\s+[A-Z0-9&§., /-]+?)*?)\s+also taken\b', lambda m: 'nếu cũng đã học ' + re.sub(r'\b(and|or)\b', lambda x: {'and':'và','or':'hoặc'}[x[0]], m[2]) + ' của ' + m[1])
rule(r'\bsee (also |now )?(' + REF + r')\s+(combined entry|entry)\b', lambda m: ('xem thêm' if m[1]=='also ' else 'xem') + (' mục gộp của ' if m[3]=='combined entry' else ' mục của ') + m[2])
rule(r'\bfor ([A-Z][A-Z& ]*?) majors only\b', r'chỉ dành cho sinh viên ngành \1')
rule(r'\b([A-Z][A-Z& ]*?) major only with grade of 2\.0 or higher\b', r'ngành \1 chỉ khi đạt điểm từ 2.0 trở lên')
rule(r'\b([A-Z][A-Z& ]*?) major\b', r'ngành \1')
rule(r'\b(AUT|WIN|SPR|SUM) Qtr\. (\d{4})', lambda m: {'AUT':'HK Thu','WIN':'HK Đông','SPR':'HK Xuân','SUM':'HK Hè'}[m[1]]+' '+m[2])
rule(rf'\bmax\.\s*({R}) credits? allowed overall for series\b', r'cho phép tối đa \1 tín chỉ cho cả chuỗi môn')
rule(rf'\bmax\.\s*({R}) (?:credits?|cr\.) allowed\b', r'cho phép tối đa \1 tín chỉ')
rule(rf'\bcredits? allowed var(?:ies|y) ({R})(?: or ({N}))?', lambda m: 'số tín chỉ cho phép '+('là '+m[1]+' hoặc '+m[2] if m[2] else 'dao động từ '+m[1]))
rule(rf'\b({R}) (?:credits?|cr\.) allowed\b', r'cho phép \1 tín chỉ')
rule(rf'\bif both courses taken for ({R}) credits total\b', r'nếu đã học cả hai môn với tổng cộng \1 tín chỉ')
rule(rf'\bif (?:a )?total of ({R}) credits (taken|completed)\b', lambda m: 'nếu đã '+('hoàn thành' if m[2]=='completed' else 'học')+' tổng cộng '+m[1]+' tín chỉ')
rule(rf'\bif all ({R}) credits (taken|completed)\b', lambda m: 'nếu đã '+('hoàn thành' if m[2]=='completed' else 'học')+' đủ '+m[1]+' tín chỉ')
rule(rf'\bif ({R}) or more credits taken\b', r'nếu đã học ít nhất \1 tín chỉ')
rule(rf'\bif ({R}) credits taken\b', r'nếu đã học \1 tín chỉ')
rule(rf'\btotal ({R}) credits, then\b', r'có tổng cộng \1 tín chỉ, thì')
rule(rf'\bif ({R}) credits\b', r'nếu đã học \1 tín chỉ')
rule(r'\bif both ([A-Z0-9&§., /-]+?) taken\b', r'nếu đã học cả hai môn \1')
rule(r'\bif (either )?([A-Z0-9&§., /-]+?(?: or [A-Z0-9&§., /-]+?)?) (?:is )?also taken\b', lambda m: 'nếu cũng đã học '+('một trong hai môn ' if m[1] else '')+m[2].replace(' or ',' hoặc '))
PHRASES = {
'Limited credit within specified disciplines. For details, click the (LC) link within individual equivalency entries.':'Giới hạn tín chỉ trong các lĩnh vực được chỉ định. Để biết thêm chi tiết, nhấp vào liên kết (LC) trong từng mục tương đương.',
'if course content is related to Journalism':'nếu nội dung khóa học liên quan đến ngành Journalism',
'cannot be used toward Biology degree':'không được tính vào ngành Biology',
'depending on course content':'tùy vào nội dung khóa học',
'is needed to satisfy that requirement':'cần để đáp ứng yêu cầu đó',
'may transfer as academic elective with':'có thể chuyển đổi thành tín chỉ tự chọn với',
'does not transfer as':'không được chuyển đổi thành',
'nursing requirement':'yêu cầu ngành Nursing',
'may be taken to satisfy UW’s':'có thể học để đáp ứng yêu cầu của UW về',
'may not be applied toward':'không được tính vào',
'foreign language admission or proficiency requirements':'yêu cầu ngoại ngữ đầu vào hoặc yêu cầu trình độ ngoại ngữ',
'UW foreign language admission requirement':'yêu cầu ngoại ngữ đầu vào của UW',
'UW foreign language admissions requirement':'yêu cầu ngoại ngữ đầu vào của UW',
'UW foreign language proficiency requirement':'yêu cầu trình độ ngoại ngữ của UW',
'UW foreign language proficiency':'trình độ ngoại ngữ của UW',
'foreign language admission requirement':'yêu cầu ngoại ngữ đầu vào',
'foreign language admissions requirement':'yêu cầu ngoại ngữ đầu vào',
'foreign language proficiency requirement':'yêu cầu trình độ ngoại ngữ',
'foreign language proficiency':'trình độ ngoại ngữ',
'with a grade of 2.0 or higher':'với điểm từ 2.0 trở lên',
'with grade of 2.0 or higher':'với điểm từ 2.0 trở lên',
'if both courses taken':'nếu đã học cả hai môn', 'if both taken':'nếu đã học cả hai môn',
'if all courses taken':'nếu đã học tất cả các môn',
'if two or more courses taken':'nếu đã học ít nhất hai môn',
'if all three courses taken':'nếu đã học cả ba môn','if all three taken':'nếu đã học cả ba môn',
'if all four courses taken':'nếu đã học cả bốn môn','if all 4 courses taken':'nếu đã học cả 4 môn',
'if all six courses taken':'nếu đã học cả sáu môn',
'credit not allowed for both':'không cấp tín chỉ cho cả hai môn','but not both':'nhưng không được tính cả hai',
'for either course':'cho một trong hai môn','for any course':'cho bất kỳ môn nào','for either':'cho một trong hai môn',
'see individual and combined entries':'xem từng mục riêng và các mục gộp','see individual entries below':'xem từng mục riêng phía dưới','see combined entries below':'xem các mục gộp phía dưới','see below entries':'xem các mục phía dưới',
'see individual entries':'xem từng mục riêng','see individual courses':'xem từng môn riêng','individual courses':'từng môn riêng',
'combined entry':'mục gộp','as above':'như trên','as below':'như dưới đây',
'Counts toward':'được tính vào','does not count toward':'không được tính vào','degree only':'chỉ dành cho bằng cấp',
'In either case':'Trong cả hai trường hợp','also satisfies':'cũng đáp ứng','satisfies':'đáp ứng',
'Further study':'Further study','Further studies':'Further studies','numeric equivalent':'numeric equivalent',
'No credit':'Không có tín chỉ','no credit':'không có tín chỉ','formerly':'trước đây là','prior to':'trước','or later':'hoặc sau đó',
'if taken':'nếu đã học','if either':'nếu đã học một trong hai môn','if both':'nếu đã học cả hai môn','also taken':'cũng đã học','is also taken':'cũng đã học','taken':'đã học',
'otherwise':'nếu không','see also':'xem thêm','see now':'xem','see':'xem','entry':'mục','max.':'tối đa','each':'mỗi môn','and':'và','or':'hoặc','for':'cho','if':'nếu','If':'Nếu', 'Otherwise':'Nếu không', "If all three taken": "nếu đã học cả ba môn",
}
PHRASES['if all five courses taken'] = 'nếu đã học cả năm môn'
for source in sorted(PHRASES,key=len,reverse=True):
    phrase(source,PHRASES[source])

# At each position choose the longest matching rule; ties favor contextual rules.
RULES = [(re.compile(p), r) for p,r in RULES]
@cache
def translate_equivalent(text):
    parts = []
    pos = 0
    changed = False
    while pos < len(text):
        best = None
        for pattern, replacement in RULES:
            m = pattern.match(text,pos)
            if m and (best is None or m.end()>best[0].end()):
                best = (m,replacement)
        if best:
            m,r = best
            value = r(m) if callable(r) else m.expand(r)
            parts.append(value)
            changed = changed or value != m.group()
            pos = m.end()
        else:
            # Unknown lowercase text must be reviewed; uppercase course codes stay intact.
            if text[pos].islower():
                return None, 'flagged'
            parts.append(text[pos])
            pos += 1
    return ''.join(parts), 'translated' if changed else 'unchanged'


QUARTERS = {
    "AUT": "HK Thu",
    "WIN": "HK Đông",
    "SPR": "HK Xuân",
    "SUM": "HK Hè"
}

DATE = r"(?:AUT|WIN|SPR|SUM) Qtr\. \d{4}"

COURSE = r"(?:[A-Z][A-Z&-]*\s+)?\d{1,3}[A-Z]?"
COURSE_LIST = rf"{COURSE}(?:,\s*{COURSE})*"

CLAUSE = (
    rf"(?:Prior to {DATE}"
    rf"|{DATE}(?: thru {DATE})?(?: only)?"
    rf"|thru {DATE})"
    rf"(?: for {COURSE_LIST})?"
)

VALID_FORMAT = re.compile(
    rf"{CLAUSE}(?:(?:;\s*|,\s*(?:and\s+)?|\s+and\s+){CLAUSE})*"
)


@cache
def translate_date(text):
    text = text.strip()

    # Preserve ""
    if text == "":
        return ""

    # Special phrases (case-insensitive)
    if text.lower() == "see individual entries":
        return "Xem từng mục riêng"

    # Reject unrecognized formats
    if not VALID_FORMAT.fullmatch(text):
        return None

    # Translate quarter/year combinations
    result = re.sub(
        r"(AUT|WIN|SPR|SUM) Qtr\. (\d{4})",
        lambda m: f"{QUARTERS[m[1]]} {m[2]}",
        text
    )

    # Translate "only"
    result = re.sub(
        r"(HK (?:Thu|Đông|Xuân|Hè) \d{4}) only\b",
        r"Chỉ trong \1",
        result
    )

    # Translate connectors
    replacements = {
        "Prior to": "Trước",
        "thru": "đến hết",
        "for": "cho",
        "and": "và"
    }

    for original, translated in replacements.items():
        result = re.sub(
            rf"\b{re.escape(original)}\b",
            translated,
            result
        )

    return result


ADVISORY = {
    ' "Numeric equivalent assigned only after testing by Dept. of Asian Languages and Literature"': ' "Điểm tương đương sẽ được ghi nhận sau khi được kiểm tra bởi Dept. of Asian Languages and Literature"',
    'Further studies': 'Học tiếp',
    'Further study': 'Học tiếp',
    'LC': 'LC',
    'Limited Credit: At UW if both CHEM 120 and CHEM 142 taken, a max of 5 credits allowed.': 'Giới hạn tín chỉ: tại UW, nếu đã học cả CHEM 120 và CHEM 142 thì chỉ được tính tối đa 5 tín chỉ.',
    'Limited Credit: a maximum of 15 credits total will be allowed overall for GEN ST 350 course work': 'Giới hạn tín chỉ: chỉ được tính tối đa 15 tín chỉ cho toàn bộ các lớp GEN ST 350',
    'Limited Credit: a maximum of 15 credits total will be allowed overall for GEN ST 391 course work': 'Giới hạn tín chỉ: chỉ được tính tối đa 15 tín chỉ cho toàn bộ các lớp GEN ST 391',
    'Limited Credit: a maximum of 15 credits will be allowed overall for LSJ XX courses, and a maximum of 15 credits will be allowed overall for UW XX courses related to LSJ — with a maximum of 30 credits total allowed for combination of all courses with LSJ-related content, listed under any discipline': 'Giới hạn tín chỉ: chỉ được tính tối đa 15 tín chỉ cho các lớp LSJ XX và tối đa 15 tín chỉ cho các lớp UW XX liên quan đến LSJ; tổng số tín chỉ cho tất cả các lớp có nội dung liên quan đến LSJ không được vượt quá 30, bất kể các lớp đó thuộc ngành nào',
    'Limited Credit: a maximum of 15 credits will transfer for all LSJ XX courses and a maximum of 15 credits will transfer for all UW XX courses related to LSJ - a maximum of 30 credits for all courses with LSJ-related content, listed under any discipline': 'Giới hạn tín chỉ: tối đa 15 tín chỉ sẽ được chuyển tiếp cho mọi lớp LSJ XX và tối đa 15 tín chỉ sẽ được chuyển tiếp cho mọi lớp UW XX liên quan đến LSJ — tối đa 30 tín chỉ cho mọi lớp với nội dung liên quan đến LSJ, dù lớp đó thuộc bất kì ngành nào',
    'Limited Credit: a maximum of 15 credits will transfer for all LSJ XX courses and a maximum of 15 credits will transfer for all UW XX courses related to LSJ — a maximum of 30 credits for all courses with LSJ-related content, listed under any discipline': 'Giới hạn tín chỉ: tối đa 15 tín chỉ sẽ được chuyển tiếp cho mọi lớp LSJ XX và tối đa 15 tín chỉ sẽ được chuyển tiếp cho mọi lớp UW XX liên quan đến LSJ — tối đa 30 tín chỉ cho mọi lớp với nội dung liên quan đến LSJ, dù lớp đó thuộc bất kì ngành nào',
    'Limited Credit: a maximum of 19 credits total will be allowed for any combination of all ECFS and EDUC XX courses flagged with the LC designation': 'Giới hạn tín chỉ: chỉ được tính tổng cộng tối đa 19 tín chỉ cho mọi tổ hợp các lớp ECFS và EDUC XX có ký hiệu LC',
    'Limited Credit: a maximum of 3 credits total will be allowed for combination of all COM XX courses flagged with the LC designation': 'Giới hạn tín chỉ: chỉ được tính tổng cộng tối đa 3 tín chỉ cho tất cả các lớp COM XX có ký hiệu LC',
    'Limited Credit: a maximum of 3 credits total will be allowed for combination of all PE activity Courses': 'Giới hạn tín chỉ: chỉ được tính tổng cộng tối đa 3 tín chỉ cho tất cả các lớp thể dục PE',
    'Limited Credit: a maximum of 3 credits total will be allowed for combination of all PE activity courses': 'Giới hạn tín chỉ: chỉ được tính tổng cộng tối đa 3 tín chỉ cho tất cả các lớp thể dục PE',
    'Limited Credit: a maximum of 3 credits total will be allowed overall for GEN ST 101 course work': 'Giới hạn tín chỉ: chỉ được tính tối đa 3 tín chỉ cho toàn bộ các lớp GEN ST 101',
    'Limited Credit: a maximum of 3 credits total will transfer for all GEN ST 101 course work': 'Giới hạn tín chỉ: tối đa 3 tín chỉ sẽ được chuyển tiếp cho mọi lớp GEN ST 101',
    'Limited Credit: a maximum of 3 credits will be allowed for combination of all COM XX courses flagged with the LC designation': 'Giới hạn tín chỉ: chỉ được tính tổng cộng tối đa 3 tín chỉ cho tất cả các lớp COM XX có ký hiệu LC',
    'Limited Credit: a maximum of 3 credits will transfer for all COM XX courses flagged with LC': 'Giới hạn tín chỉ: tối đa 3 tín chỉ sẽ được chuyển tiếp cho mọi lớp COM XX bị đánh dấu LC',
    'Limited Credit: a maximum of 3 credits will transfer for all GEN ST 101 course work': 'Giới hạn tín chỉ: tối đa 3 tín chỉ sẽ được chuyển tiếp cho mọi lớp GEN ST 101',
    'Limited Credit: a maximum of 3 credits will transfer for all GEN ST 101 or 180 course work': 'Giới hạn tín chỉ: tối đa 3 tín chỉ sẽ được chuyển tiếp cho tất cả các lớp GEN ST 101 hoặc 180',
    'Limited Credit: a maximum of 3 credits will transfer for all PE activity courses': 'Giới hạn tín chỉ: tối đa 3 tín chỉ sẽ được chuyển tiếp cho mọi lớp thể dục PE',
    'Limited Credit: a maximum of 38 credits total may be converted to NURS prefix after validation by UW Nursing Program': 'Giới hạn tín chỉ: tối đa 38 tín chỉ sẽ được chuyển hóa thành tín chỉ với mã môn NURS sau khi được chấp thuận bởi UW Nursing Program',
    'Limited Credit: a maximum of 38 credits total may be converted to the NURS prefix after validation by UW Nursing Program': 'Giới hạn tín chỉ: tối đa 38 tín chỉ sẽ được chuyển hóa thành tín chỉ với mã môn NURS sau khi được chấp thuận bởi UW Nursing Program',
    'Limited Credit: credit allowed only if accepted into UW Dental Hygiene Program': 'Giới hạn tín chỉ: tín chỉ chỉ được tính nếu được nhận vào UW Dental Hygiene Program',
    'Limited Credit: credit will transfer only if accepted into UW Dental Hygiene Program': 'Giới hạn tín chỉ: tín chỉ chỉ được chuyển tiếp nếu được chấp nhận vào UW Dental Hygiene Program',
    'Limited Credits': 'Giới hạn tín chỉ',
    'Note: Students wanting further Arabic language study at the UW should contact UW Near Eastern Languages & Civilization for placement': 'Lưu ý: Sinh viên nào muốn tiếp tục theo học ngôn ngũ Ả Rập tại UW nên liên hệ với UW Near Eastern Languages & Civilization để được thi xếp lớp',
    'Note: Students wanting further Chinese language study at the UW should contact UW Asian Languages & Literature for placement': 'Lưu ý: Sinh viên muốn tiếp tục học tiếng Trung tại UW nên liên hệ với UW Asian Languages & Literature để được xếp lớp.',
    'Numeric equivalent assigned only after testing by Dept. of Asian Languages and Literature': 'Điểm tương đương sẽ được ghi nhận sau khi được kiểm tra bởi Dept. of Asian Languages and Literature',
    'Students wanting further Arabic language study at the UW should contact UW Near Eastern Languages & Civilization for placement': 'Sinh viên nào muốn tiếp tục theo học ngôn ngũ Ả Rập tại UW nên liên hệ với UW Near Eastern Languages & Civilization để được thi xếp lớp',
    'Students wanting further Chinese language study at the UW should contact UW Asian Languages & Literature for placement': 'Sinh viên muốn tiếp tục học tiếng Trung tại UW nên liên hệ với UW Asian Languages & Literature để được xếp lớp.',
    'Students wanting further Chinese language study at the UW should contact UW Asian Languages and Literature for placement': 'Sinh viên muốn tiếp tục học tiếng Trung tại UW nên liên hệ với UW Asian Languages and Literature để được xếp lớp.',
    'Students wanting further Korean language study at UW should contact UW Asian Language and Literature for placement': 'Sinh viên muốn tiếp tục học tiếng Hàn tại UW nên liên hệ với UW Asian Language and Literature để được xếp lớp.',
    'Students wanting further Korean language study at the UW should contact UW Asian Languages & Literature for placement': 'Sinh viên muốn tiếp tục học tiếng Hàn tại UW nên liên hệ với UW Asian Languages & Literature để được xếp lớp.',
    'a maximum of 15 credits will transfer for all LSJ XX courses and a maximum of 15 credits will transfer for all UW XX courses related to LSJ — a maximum of 30 credits for all courses with LSJ-related content, listed under any discipline': 'tối đa 15 tín chỉ sẽ được chuyển tiếp cho mọi lớp LSJ XX và tối đa 15 tín chỉ sẽ được chuyển tiếp cho mọi lớp UW XX liên quan đến LSJ — tối đa 30 tín chỉ cho mọi lớp với nội dung liên quan đến LSJ, dù lớp đó thuộc bất kì ngành nào',
    'a maximum of 3 credits total will transfer for all GEN ST 101 course work': 'tối đa 3 tín chỉ sẽ được chuyển tiếp cho mọi lớp GEN ST 101',
    'a maximum of 3 credits will transfer for all COM XX courses flagged with LC': 'tối đa 3 tín chỉ sẽ được chuyển tiếp cho mọi lớp COM XX bị đánh dấu LC',
    'a maximum of 3 credits will transfer for all PE activity courses': 'tối đa 3 tín chỉ sẽ được chuyển tiếp cho mọi lớp thể dục PE',
    'a maximum of 38 credits total may be converted to the NURS prefix after validation by UW Nursing Program': 'tối đa 38 tín chỉ sẽ được chuyển hóa thành tín chỉ với mã môn NURS sau khi được chấp thuận bởi UW Nursing Program',
    'credit will transfer only if accepted into UW Dental Hygiene Program': 'tín chỉ chỉ được chuyển tiếp nếu được chấp nhận vào UW Dental Hygiene Program',
    'numeric equivalent': 'điểm tương đương',
}


EQUIVALENCY_FIELDS = ('community_college_course', 'uw_equivalent', 'effective_date')


def translate_value(field, value):
    if value is None:
        return None
    if field == 'advisory':
        if not value.strip():
            return value
        return ADVISORY[value]
    if field == 'effective_date':
        result = translate_date(value)
        if result is not None:
            return result
    else:
        translator = translate_course if field == 'community_college_course' else translate_equivalent
        result, status = translator(value)
        if status != 'flagged':
            return result
    raise ValueError(f'Unrecognized {field}: {value!r}')


def translated_values(row, fields, location):
    values = []
    for field in fields:
        try:
            values.append(translate_value(field, row[field]))
        except (KeyError, ValueError) as error:
            raise ValueError(f'{location}, {field}: {row[field]!r}') from error
    return values


def translate_database(source, destination):
    with closing(sqlite3.connect(source.as_uri() + '?mode=ro', uri=True)) as original:
        with closing(sqlite3.connect(destination)) as db:
            original.backup(db)
            db.row_factory = sqlite3.Row
            with db:
                for table, fields in [('equivalencies', EQUIVALENCY_FIELDS), ('advisory', ('advisory',))]:
                    columns = ', '.join(fields)
                    assignments = ', '.join(f'{field} = ?' for field in fields)
                    rows = db.execute(f'SELECT rowid, {columns} FROM {table} ORDER BY rowid').fetchall()
                    changes = []
                    for row in rows:
                        rowid = row['rowid']
                        values = translated_values(row, fields, f'{table} rowid {rowid}')
                        if values != [row[field] for field in fields]:
                            changes.append((*values, rowid))
                    db.executemany(f'UPDATE {table} SET {assignments} WHERE rowid = ?', changes)


def translate_csv(source, destination):
    with source.open(encoding='utf-8-sig', newline='') as infile:
        reader = csv.DictReader(infile)
        header = reader.fieldnames or []
        if all(field in header for field in EQUIVALENCY_FIELDS):
            fields = EQUIVALENCY_FIELDS
        elif 'advisory' in header:
            fields = ('advisory',)
        else:
            raise ValueError('Expected equivalency or advisory columns')
        with destination.open('w', encoding='utf-8-sig', newline='') as outfile:
            writer = csv.DictWriter(outfile, fieldnames=header)
            writer.writeheader()
            for row in reader:
                values = translated_values(row, fields, f'CSV line {reader.line_num}')
                row.update(zip(fields, values))
                writer.writerow(row)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('input', type=Path, help='English SQLite database or CSV')
    parser.add_argument('-o', '--output', type=Path, help='Default: input name with _vi suffix')
    args = parser.parse_args()
    source = args.input.resolve(strict=True)
    output = (args.output or source.with_stem(source.stem + '_vi')).resolve()
    if source == output or (output.exists() and output.samefile(source)):
        parser.error('Choose a different output file from the English source')
    handlers = {'.csv': translate_csv, '.db': translate_database, '.sqlite': translate_database,
                '.sqlite3': translate_database}
    if source.suffix.lower() not in handlers:
        parser.error('Expected a CSV or SQLite input')
    with NamedTemporaryFile(dir=output.parent, delete=False) as temp:
        staged = Path(temp.name)
    try:
        handlers[source.suffix.lower()](source, staged)
        staged.replace(output)
    finally:
        staged.unlink(missing_ok=True)
    print(output)


if __name__ == '__main__':
    main()

