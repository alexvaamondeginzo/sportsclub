-- Consent to appear with photo and name in MAGMA's sticker album (seen by
-- players of other clubs). Enum values go in their own file: the next
-- migration uses it.
alter type public.consent_kind add value if not exists 'stickers';
