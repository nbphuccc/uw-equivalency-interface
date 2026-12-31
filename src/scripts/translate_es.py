"""Translate an English equivalencies SQLite database or CSV into Spanish."""

import argparse
import csv
import re
import sqlite3
from contextlib import closing
from functools import cache
from pathlib import Path
from tempfile import NamedTemporaryFile

TRANSLATIONS = {'North and Central campuses': 'campus de North y Central',
 'South campuses': 'campus de South',
 '[Central]': '[campus de Central]',
 'Central, North, and South campuses': 'campus de Central, North y South',
 'North and South campuses only': 'solo en los campus de North y South',
 'Central and South campuses': 'campus de Central y South',
 'North and South campuses': 'campus de North y South',
 'South and North': 'campus de South y North',
 'Central campus': 'campus de Central',
 'North campuses': 'campus de North',
 'North campus': 'campus de North',
 'South campus': 'campus de South',
 'combined entry for Central campus': 'entrada combinada del campus de Central',
 'combined entry for North campus': 'entrada combinada del campus de North',
 'combined entry above': 'entrada combinada anterior',
 'combined entry below': 'entrada combinada siguiente',
 'at Central campus': 'en el campus de Central',
 'at North campus': 'en el campus de North',
 'at South campus': 'en el campus de South',
 'above': 'arriba',
 'below': 'abajo',
 'combined entries of': 'entradas combinadas de',
 'combined entry of': 'entrada combinada de',
 'combined entries': 'entradas combinadas',
 'combined entry': 'entrada combinada',
 'combinedentry': 'entrada combinada',
 'entry above': 'entrada anterior',
 'see also preceding': 'véase también la entrada anterior',
 'see also': 'véase también',
 'see now': 'véase',
 'was the same as': 'antes era equivalente a',
 'was same as': 'antes era equivalente a',
 'now same as': 'ahora es equivalente a',
 'same as': 'equivalente a',
 'series is formerly': 'la serie antes era',
 'series same as': 'serie equivalente a',
 'for series': 'para toda la serie',
 'or combination': 'o una combinación',
 'no max.': 'sin límite',
 'no max': 'sin límite',
 'max.': 'máximo',
 'max': 'máximo',
 'formerly': 'anteriormente',
 'previously': 'anteriormente',
 'was': 'antes era',
 'each': 'cada curso',
 'entry': 'entrada',
 'see': 'véase',
 'var.': 'variable',
 'and': 'y',
 'or': 'o'}
TRANSLATIONS['see also previous combined entry of'] = 'véase también la entrada combinada anterior de'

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
def credits(n):
    return n + (" crédito" if n in ("1", "1.0") else " créditos")

RULES = []
def rule(pattern, replacement):
    RULES.append((pattern, replacement))

def phrase(source, target):
    rule(r'(?<![A-Za-z])' + re.escape(source).replace(r'\ ', r'\s+') + r'(?![A-Za-z])', target)

N = r'\d+(?:\.\d+)?'
R = rf'{N}(?:\s*-\s*{N})?'
REF = r'[A-Z][A-Z& -]*?\s+\d[A-Z0-9.]*'
rule(r'\bif (Pierce College|Clark|HCC|SCCD|TCC|LCC|BCC|CenC)[’\']s\s+([A-Z0-9&§., /-]+?(?:\s+(?:and|or)\s+[A-Z0-9&§., /-]+?)*?)\s+also taken\b', lambda m: 'si también se ha cursado ' + re.sub(r'\b(and|or)\b', lambda x: {'and':'y','or':'o'}[x[0]], m[2]) + ' de ' + m[1])
rule(r'\bsee (also |now )?(' + REF + r')\s+(combined entry|entry)\b', lambda m: ('véase también' if m[1]=='also ' else 'véase') + (' la entrada combinada de ' if m[3]=='combined entry' else ' la entrada de ') + m[2])
rule(r'\bfor ([A-Z][A-Z& ]*?) majors only\b', r'solo para estudiantes de \1')
rule(r'\b([A-Z][A-Z& ]*?) major only with grade of 2\.0 or higher\b', r'especialidad de \1 solo con una calificación de 2.0 o superior')
rule(r'\b([A-Z][A-Z& ]*?) major\b', r'especialidad de \1')
rule(r'\b(AUT|WIN|SPR|SUM) Qtr\. (\d{4})', lambda m: {'AUT':'Trimestre de otoño de','WIN':'Trimestre de invierno de','SPR':'Trimestre de primavera de','SUM':'Trimestre de verano de'}[m[1]]+' '+m[2])
rule(rf'\bmax\.\s*({R}) credits? allowed overall for series\b', lambda m: 'se permite un máximo de '+credits(m[1])+' para toda la serie')
rule(rf'\bmax\.\s*({R}) (?:credits?|cr\.) allowed\b', lambda m: 'se permite un máximo de '+credits(m[1]))
rule(rf'\bcredits? allowed var(?:ies|y) ({R})(?: or ({N}))?', lambda m: 'la cantidad de créditos permitida '+('es '+m[1]+' o '+m[2] if m[2] else 'varía entre '+m[1]))
rule(rf'\b({R}) (?:credits?|cr\.) allowed\b', lambda m: 'se permite un total de '+credits(m[1]))
rule(rf'\bif both courses taken for ({R}) credits total\b', lambda m: 'si se han cursado ambos cursos con un total de '+credits(m[1]))
rule(rf'\bif (?:a )?total of ({R}) credits (taken|completed)\b', lambda m: 'si se han '+('completado' if m[2]=='completed' else 'cursado')+' un total de '+credits(m[1]))
rule(rf'\bif all ({R}) credits (taken|completed)\b', lambda m: 'si se han '+('completado' if m[2]=='completed' else 'cursado')+' los '+credits(m[1]))
rule(rf'\bif ({R}) or more credits taken\b', lambda m: 'si se han cursado al menos '+credits(m[1]))
rule(rf'\bif ({R}) credits taken\b', lambda m: 'si se han cursado '+credits(m[1]))
rule(rf'\btotal ({R}) credits, then\b', lambda m: 'con un total de '+credits(m[1])+', entonces')
rule(rf'\bif ({R}) credits\b', lambda m: 'si se han cursado '+credits(m[1]))
rule(r'\bif both ([A-Z0-9&§., /-]+?) taken\b', r'si se han cursado ambos cursos \1')
rule(r'\bif (either )?([A-Z0-9&§., /-]+?(?: or [A-Z0-9&§., /-]+?)?) (?:is )?also taken\b', lambda m: 'si también se ha cursado '+('uno de los dos cursos ' if m[1] else '')+m[2].replace(' or ',' o '))
PHRASES = {'Limited credit within specified disciplines. For details, click the (LC) link within individual equivalency entries.': 'Créditos '
                                                                                                                         'limitados '
                                                                                                                         'en '
                                                                                                                         'determinadas '
                                                                                                                         'disciplinas. '
                                                                                                                         'Para '
                                                                                                                         'más '
                                                                                                                         'detalles, '
                                                                                                                         'haga '
                                                                                                                         'clic '
                                                                                                                         'en '
                                                                                                                         'el '
                                                                                                                         'enlace '
                                                                                                                         '(LC) '
                                                                                                                         'de '
                                                                                                                         'cada '
                                                                                                                         'entrada '
                                                                                                                         'de '
                                                                                                                         'equivalencia.',
 'if course content is related to Journalism': 'si el contenido del curso está relacionado con Journalism',
 'cannot be used toward Biology degree': 'no se puede aplicar al título en Biology',
 'depending on course content': 'según el contenido del curso',
 'is needed to satisfy that requirement': 'se necesita para cumplir ese requisito',
 'may transfer as academic elective with': 'puede transferirse como crédito optativo académico con',
 'does not transfer as': 'no se transfiere como',
 'nursing requirement': 'requisito de Nursing',
 'may be taken to satisfy UW’s': 'puede cursarse para cumplir el requisito de UW de',
 'may not be applied toward': 'no se puede aplicar a',
 'foreign language admission or proficiency requirements': 'requisitos de admisión o dominio de un idioma extranjero',
 'UW foreign language admission requirement': 'requisito de admisión de idioma extranjero de UW',
 'UW foreign language admissions requirement': 'requisito de admisión de idioma extranjero de UW',
 'UW foreign language proficiency requirement': 'requisito de dominio de un idioma extranjero de UW',
 'UW foreign language proficiency': 'dominio de un idioma extranjero de UW',
 'foreign language admission requirement': 'requisito de admisión de idioma extranjero',
 'foreign language admissions requirement': 'requisito de admisión de idioma extranjero',
 'foreign language proficiency requirement': 'requisito de dominio de un idioma extranjero',
 'foreign language proficiency': 'dominio de un idioma extranjero',
 'with a grade of 2.0 or higher': 'con una calificación de 2.0 o superior',
 'with grade of 2.0 or higher': 'con una calificación de 2.0 o superior',
 'if both courses taken': 'si se han cursado ambos cursos',
 'if both taken': 'si se han cursado ambos cursos',
 'if all courses taken': 'si se han cursado todos los cursos',
 'if two or more courses taken': 'si se han cursado dos o más cursos',
 'if all three courses taken': 'si se han cursado los tres cursos',
 'if all three taken': 'si se han cursado los tres cursos',
 'if all four courses taken': 'si se han cursado los cuatro cursos',
 'if all 4 courses taken': 'si se han cursado los 4 cursos',
 'if all six courses taken': 'si se han cursado los seis cursos',
 'credit not allowed for both': 'no se conceden créditos por ambos',
 'but not both': 'pero no por ambos',
 'for either course': 'para cualquiera de los dos cursos',
 'for any course': 'para cualquier curso',
 'for either': 'para cualquiera de los dos',
 'see individual and combined entries': 'véanse las entradas individuales y combinadas',
 'see individual entries below': 'véanse las entradas individuales a continuación',
 'see combined entries below': 'véanse las entradas combinadas a continuación',
 'see below entries': 'véanse las entradas a continuación',
 'see individual entries': 'véanse las entradas individuales',
 'see individual courses': 'véanse los cursos individuales',
 'individual courses': 'cursos individuales',
 'combined entry': 'entrada combinada',
 'as above': 'como se indica arriba',
 'as below': 'como se indica abajo',
 'Counts toward': 'Cuenta para',
 'does not count toward': 'no cuenta para',
 'degree only': 'solo para el título',
 'In either case': 'En cualquiera de los dos casos',
 'also satisfies': 'también cumple',
 'satisfies': 'cumple',
 'Further study': 'Further study',
 'Further studies': 'Further studies',
 'numeric equivalent': 'numeric equivalent',
 'No credit': 'Sin créditos',
 'no credit': 'sin créditos',
 'formerly': 'anteriormente',
 'prior to': 'antes de',
 'or later': 'o después',
 'if taken': 'si se ha cursado',
 'if either': 'si se ha cursado uno de los dos',
 'if both': 'si se han cursado ambos',
 'also taken': 'también se ha cursado',
 'is also taken': 'también se ha cursado',
 'taken': 'cursado',
 'otherwise': 'de lo contrario',
 'see also': 'véase también',
 'see now': 'véase',
 'see': 'véase',
 'entry': 'entrada',
 'max.': 'máximo',
 'each': 'cada curso',
 'and': 'y',
 'or': 'o',
 'for': 'para',
 'if': 'si',
 'If': 'Si',
 'Otherwise': 'De lo contrario',
 'If all three taken': 'Si se han cursado los tres cursos'}
PHRASES['if all five courses taken'] = 'si se han cursado los cinco cursos'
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
            changed = changed or value != m.group(0)
            pos = m.end()
        else:
            # Unknown lowercase text must be reviewed; uppercase course codes stay intact.
            if text[pos].islower():
                return None, 'flagged'
            parts.append(text[pos])
            pos += 1
    return ''.join(parts), 'translated' if changed else 'unchanged'


QUARTERS = {
    "AUT": "Trimestre de otoño de",
    "WIN": "Trimestre de invierno de",
    "SPR": "Trimestre de primavera de",
    "SUM": "Trimestre de verano de"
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
        return "Véanse las entradas individuales"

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
        r"(Trimestre de (?:otoño|invierno|primavera|verano) de \d{4}) only\b",
        r"Solo en \1",
        result
    )

    # Translate connectors
    replacements = {
        "Prior to": "Antes de",
        "thru": "hasta (inclusive)",
        "for": "para",
        "and": "y"
    }

    for original, translated in replacements.items():
        result = re.sub(
            rf"\b{re.escape(original)}\b",
            translated,
            result
        )

    return result


ADVISORY = {
    ' "Numeric equivalent assigned only after testing by Dept. of Asian Languages and Literature"': ' "La calificación equivalente se asigna únicamente tras una evaluación por Dept. of Asian Languages and Literature."',
    'Further study': 'Estudios adicionales',
    'LC': 'LC',
    'Limited Credit': 'Créditos limitados',
    'Limited Credit: At UW if both CHEM 120 and CHEM 142 taken, a max of 5 credits allowed.': 'Créditos limitados: en UW, si se han cursado tanto CHEM 120 como CHEM 142, se permite un máximo de 5 créditos.',
    'Limited Credit: a maximum of 15 credits total will be allowed overall for GEN ST 350 course work': 'Créditos limitados: se permitirá un máximo de 15 créditos en total por todos los cursos GEN ST 350.',
    'Limited Credit: a maximum of 15 credits total will be allowed overall for GEN ST 391 course work': 'Créditos limitados: se permitirá un máximo de 15 créditos en total por todos los cursos GEN ST 391.',
    'Limited Credit: a maximum of 15 credits will be allowed overall for LSJ XX courses, and a maximum of 15 credits will be allowed overall for UW XX courses related to LSJ — with a maximum of 30 credits total allowed for combination of all courses with LSJ-related content, listed under any discipline': 'Créditos limitados: se permitirá un máximo de 15 créditos por todos los cursos LSJ XX y un máximo de 15 créditos por todos los cursos UW XX relacionados con LSJ — con un máximo de 30 créditos en total por la combinación de todos los cursos con contenido relacionado con LSJ, independientemente de la disciplina.',
    'Limited Credit: a maximum of 15 credits will transfer for all LSJ XX courses and a maximum of 15 credits will transfer for all UW XX courses related to LSJ - a maximum of 30 credits for all courses with LSJ-related content, listed under any discipline': 'Créditos limitados: se transferirá un máximo de 15 créditos por todos los cursos LSJ XX y un máximo de 15 créditos por todos los cursos UW XX relacionados con LSJ - un máximo de 30 créditos por todos los cursos con contenido relacionado con LSJ, independientemente de la disciplina.',
    'Limited Credit: a maximum of 15 credits will transfer for all LSJ XX courses and a maximum of 15 credits will transfer for all UW XX courses related to LSJ — a maximum of 30 credits for all courses with LSJ-related content, listed under any discipline': 'Créditos limitados: se transferirá un máximo de 15 créditos por todos los cursos LSJ XX y un máximo de 15 créditos por todos los cursos UW XX relacionados con LSJ — un máximo de 30 créditos por todos los cursos con contenido relacionado con LSJ, independientemente de la disciplina.',
    'Limited Credit: a maximum of 19 credits total will be allowed for any combination of all ECFS and EDUC XX courses flagged with the LC designation': 'Créditos limitados: se permitirá un máximo de 19 créditos en total por cualquier combinación de todos los cursos ECFS y EDUC XX marcados con LC.',
    'Limited Credit: a maximum of 3 credits total will be allowed for combination of all COM XX courses flagged with the LC designation': 'Créditos limitados: se permitirá un máximo de 3 créditos en total por la combinación de todos los cursos COM XX marcados con LC.',
    'Limited Credit: a maximum of 3 credits total will be allowed for combination of all PE activity Courses': 'Créditos limitados: se permitirá un máximo de 3 créditos en total por la combinación de todos los cursos de actividad física PE.',
    'Limited Credit: a maximum of 3 credits total will be allowed for combination of all PE activity courses': 'Créditos limitados: se permitirá un máximo de 3 créditos en total por la combinación de todos los cursos de actividad física PE.',
    'Limited Credit: a maximum of 3 credits total will be allowed overall for GEN ST 101 course work': 'Créditos limitados: se permitirá un máximo de 3 créditos en total por todos los cursos GEN ST 101.',
    'Limited Credit: a maximum of 3 credits total will transfer for all GEN ST 101 course work': 'Créditos limitados: se transferirá un máximo de 3 créditos en total por todos los cursos GEN ST 101.',
    'Limited Credit: a maximum of 3 credits will be allowed for combination of all COM XX courses flagged with the LC designation': 'Créditos limitados: se permitirá un máximo de 3 créditos por la combinación de todos los cursos COM XX marcados con LC.',
    'Limited Credit: a maximum of 3 credits will transfer for all COM XX courses flagged with LC': 'Créditos limitados: se transferirá un máximo de 3 créditos por todos los cursos COM XX marcados con LC.',
    'Limited Credit: a maximum of 3 credits will transfer for all GEN ST 101 course work': 'Créditos limitados: se transferirá un máximo de 3 créditos por todos los cursos GEN ST 101.',
    'Limited Credit: a maximum of 3 credits will transfer for all GEN ST 101 or 180 course work': 'Créditos limitados: se transferirá un máximo de 3 créditos por todos los cursos GEN ST 101 o 180.',
    'Limited Credit: a maximum of 3 credits will transfer for all PE activity courses': 'Créditos limitados: se transferirá un máximo de 3 créditos por todos los cursos de actividad física PE.',
    'Limited Credit: a maximum of 38 credits total may be converted to NURS prefix after validation by UW Nursing Program': 'Créditos limitados: se podrá convertir un máximo de 38 créditos en total al prefijo NURS tras la validación por UW Nursing Program.',
    'Limited Credit: a maximum of 38 credits total may be converted to the NURS prefix after validation by UW Nursing Program': 'Créditos limitados: se podrá convertir un máximo de 38 créditos en total al prefijo NURS tras la validación por UW Nursing Program.',
    'Limited Credit: credit allowed only if accepted into UW Dental Hygiene Program': 'Créditos limitados: solo se conceden créditos si se obtiene la admisión a UW Dental Hygiene Program.',
    'Limited Credit: credit will transfer only if accepted into UW Dental Hygiene Program': 'Créditos limitados: los créditos solo se transferirán si se obtiene la admisión a UW Dental Hygiene Program.',
    'Note: Students wanting further Arabic language study at the UW should contact UW Near Eastern Languages & Civilization for placement': 'Nota: los estudiantes que deseen continuar estudiando árabe en UW deben comunicarse con UW Near Eastern Languages & Civilization para determinar su nivel.',
    'Note: Students wanting further Chinese language study at the UW should contact UW Asian Languages & Literature for placement': 'Nota: los estudiantes que deseen continuar estudiando chino en UW deben comunicarse con UW Asian Languages & Literature para determinar su nivel.',
    'Numeric equivalent assigned only after testing by Dept. of Asian Languages and Literature': 'La calificación equivalente se asigna únicamente tras una evaluación por Dept. of Asian Languages and Literature.',
    'Students wanting further Arabic language study at the UW should contact UW Near Eastern Languages & Civilization for placement': 'Los estudiantes que deseen continuar estudiando árabe en UW deben comunicarse con UW Near Eastern Languages & Civilization para determinar su nivel.',
    'Students wanting further Chinese language study at the UW should contact UW Asian Languages & Literature for placement': 'Los estudiantes que deseen continuar estudiando chino en UW deben comunicarse con UW Asian Languages & Literature para determinar su nivel.',
    'Students wanting further Chinese language study at the UW should contact UW Asian Languages and Literature for placement': 'Los estudiantes que deseen continuar estudiando chino en UW deben comunicarse con UW Asian Languages and Literature para determinar su nivel.',
    'Students wanting further Korean language study at UW should contact UW Asian Language and Literature for placement': 'Los estudiantes que deseen continuar estudiando coreano en UW deben comunicarse con UW Asian Language and Literature para determinar su nivel.',
    'Students wanting further Korean language study at the UW should contact UW Asian Languages & Literature for placement': 'Los estudiantes que deseen continuar estudiando coreano en UW deben comunicarse con UW Asian Languages & Literature para determinar su nivel.',
    'numeric equivalent': 'calificación equivalente',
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
    parser.add_argument('-o', '--output', type=Path, help='Default: input name with _es suffix')
    args = parser.parse_args()
    source = args.input.resolve(strict=True)
    output = (args.output or source.with_stem(source.stem + '_es')).resolve()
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

