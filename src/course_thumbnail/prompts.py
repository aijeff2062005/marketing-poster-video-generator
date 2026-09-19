def build_prompt(subject, description, theme, background_hex):
    palette = (
        "bright airy white with refined navy and warm gold"
        if theme == "light"
        else "dramatic navy-cyan with warm gold highlights"
    )
    return f"""
Create a striking, modern and imaginative 5:4 cinematic key visual for a university course.
COURSE NAME: {subject}
COURSE DESCRIPTION: {description}
Subject accuracy is the highest priority. Identify the course's defining concepts, then depict
one concrete real-world activity where those concepts are visibly practiced. Every major person,
action, object, tool and location must directly support this course, not an adjacent discipline.
The image must make the subject recognizable without text or unexplained abstract symbolism.
Use premium cinematic photography, natural subjects, layered depth, a clear focal idea and a
{palette} palette. Keep the visual centered and fade outer edges into {background_hex}.
Use only supplied information; invent no names, numbers, addresses, places, brands or facts.
Render no written language, labels or pseudo-text. Keep text-bearing surfaces blank.
No illustration, 3D render, watermark, fake interface, logo, emblem, badge, seal, brand mark,
icon or unrelated symbol unless explicitly requested above.
""".strip()
