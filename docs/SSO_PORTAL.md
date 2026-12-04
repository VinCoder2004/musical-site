# Portal side of the musical SSO (SZKC superadmin repo)

## Env (portal)
```
MUSICAL_SSO_SECRET=<same value as in the musical app>
MUSICAL_ADMIN_URL=https://<musical-deployment>
```
`npm i jose` if the portal doesn't have it.

## Helper, e.g. lib/musicalSso.ts
```ts
import { SignJWT } from "jose";

export async function musicalSsoUrl(a: { id: string; email: string; name?: string }) {
  const token = await new SignJWT({ email: a.email, name: a.name ?? "", dept: "musical" })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(a.id)
    .setIssuer("szkc-portal")
    .setAudience("szkc-musical")
    .setIssuedAt()
    .setExpirationTime("60s")
    .setJti(crypto.randomUUID())
    .sign(new TextEncoder().encode(process.env.MUSICAL_SSO_SECRET!));
  return `${process.env.MUSICAL_ADMIN_URL}/api/sso?token=${token}`;
}
```

## proxy.ts
Where `dept === "musical"` is redirected to `/musical`, redirect to
`await musicalSsoUrl({ id, email, name })` instead (values from the verified `tkn` JWT / admin record).
The admin MUST have an email; the token is rejected without one.
