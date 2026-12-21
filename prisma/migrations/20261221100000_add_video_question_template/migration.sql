-- New template master data only; existing questions and media are preserved.
INSERT INTO pubquiz.frage_vorlagen (code, name, beschreibung, slide_typ)
VALUES ('video', 'Video', 'Ein vollständiges Video mit Ton ansehen und eine Frage beantworten.', 'video_guess')
ON CONFLICT (code) DO NOTHING;
