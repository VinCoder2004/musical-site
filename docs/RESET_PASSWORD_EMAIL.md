# Password reset email template

In Supabase: **Auth -> Email Templates -> Reset Password**, replace the link with:

```html
<h2>Reset your password</h2>
<p>Follow this link to choose a new password:</p>
<p><a href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery">Reset password</a></p>
```

Also check **Auth -> URL Configuration**: Site URL = your live address (https://musical-site-szkc.vercel.app).
