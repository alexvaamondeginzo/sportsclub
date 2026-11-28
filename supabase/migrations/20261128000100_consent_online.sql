-- Fase 3: consents given by the family in the online registration form.
-- (A new enum value needs its own migration before it can be used.)
alter type public.consent_method add value if not exists 'online';
