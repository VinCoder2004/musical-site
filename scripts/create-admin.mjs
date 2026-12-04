// Usage: npm run create-admin -- admin@szkc.example "a-password" "Full Name" [Manager|Staff]
// Creates (or promotes) a login for the musical admin. Needs SUPABASE_SERVICE_ROLE_KEY in .env.local.
import { createClient } from "@supabase/supabase-js";

const [email, password, fullName, roleArg] = process.argv.slice(2);
if (!email || !password || !fullName) {
  console.error(
    'Usage: npm run create-admin -- <email> <password (6+ chars)> "<Full Name>" [Manager|Staff]',
  );
  process.exit(1);
}
if (password.length < 6) {
  console.error("Password must be at least 6 characters.");
  process.exit(1);
}
const role = roleArg === "Staff" ? "Staff" : "Manager";
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error(
    "Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.local first.",
  );
  process.exit(1);
}

const supabase = createClient(url, key, {
  auth: { persistSession: false, autoRefreshToken: false },
});

let userId;
const created = await supabase.auth.admin.createUser({
  email,
  password,
  email_confirm: true,
});
if (created.error) {
  if (!/already|registered|exists/i.test(created.error.message)) {
    console.error("Could not create the user:", created.error.message);
    process.exit(1);
  }
  // existing account: find it and reset its password
  for (let page = 1; page <= 20 && !userId; page++) {
    const { data, error } = await supabase.auth.admin.listUsers({
      page,
      perPage: 200,
    });
    if (error) {
      console.error(error.message);
      process.exit(1);
    }
    userId = data.users.find(
      (u) => u.email?.toLowerCase() === email.toLowerCase(),
    )?.id;
    if (data.users.length < 200) break;
  }
  if (!userId) {
    console.error("User exists but could not be found.");
    process.exit(1);
  }
  await supabase.auth.admin.updateUserById(userId, {
    password,
    email_confirm: true,
  });
} else {
  userId = created.data.user.id;
}

const { error } = await supabase
  .from("musical_admins")
  .upsert({
    user_id: userId,
    full_name: fullName,
    email: email.toLowerCase(),
    role,
    active: true,
  });
if (error) {
  console.error(
    "Could not save the admin record (did you run supabase/schema.sql?):",
    error.message,
  );
  process.exit(1);
}
console.log(`Done: ${email} can now sign in at /admin as ${role}.`);
