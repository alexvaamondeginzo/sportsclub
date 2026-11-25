-- Two more consents: trips (travel with the club) and health data
-- (allergies, conditions, medication). Enum values go in their own file:
-- the next migration uses them.
alter type public.consent_kind add value if not exists 'travel';
alter type public.consent_kind add value if not exists 'health';
