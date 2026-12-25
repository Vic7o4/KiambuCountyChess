
# Kiambu County Chess Association

## Event registrations

Group registrations accept `.xlsx` workbooks with `Name`, `Email`, and `Age` columns. `Club/School` can be supplied per row or entered as the group's default in the form. Use the downloadable template for a numbered example. The registration form checks duplicate name/email pairs within the workbook, and the database prevents duplicate participants from being registered for the same event more than once.

Administrators can review registrations at **Admin → Registrations** and export the complete deduplicated list as an Excel workbook.

## Deploying registration changes

Apply pending Supabase database migrations to the linked project before deploying the frontend:

```sh
supabase link --project-ref YOUR_PROJECT_REF
supabase db push
```

The migration creates the registrations table and submission function used by the public form. Ensure the frontend deployment has `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` configured.
