// Stores blog cover photos in the public enc-blog bucket (covers/<name>.jpg).
// Auth: the database's x-enc-secret, or a short-lived single-purpose task token (enc_task_tokens, purpose blog-images).
// Body: { token?, items: [{ name, url }] } (Freepik / Magnific hosts only) or { token?, items: [{ name, data }] } (base64 JPEG, max 3 MB).
// Deployed as version 3; the clean (unwatermarked) Freepik downloads were resized to 1600px in the browser and sent as data.
