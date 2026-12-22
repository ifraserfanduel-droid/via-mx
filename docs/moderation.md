# Moderation

Reports arrive in the `content_reports` table. The app tells people they are reviewed within 24 hours, so check it daily.
Run these in the Supabase SQL editor for the `via-mx` project.

## Open reports

```sql
select r.created_at, r.reason, r.map_id, m.title, r.target_user_id, p.display_name, r.id
from public.content_reports r
left join public.maps m on m.id = r.map_id
left join public.profiles p on p.id = r.target_user_id
where r.status = 'open'
order by r.created_at;
```

## Act on a report

Take a map out of public view (the owner cannot publish it again):

```sql
update public.maps set moderation_hidden = true where id = '<map_id>';
```

Remove an abusive account: Supabase dashboard > Authentication > Users > delete. This removes everything they host.

Then close the report:

```sql
update public.content_reports set status = 'resolved' where id = '<report_id>';
```

## Word filter

```sql
insert into private.blocked_terms (term) values ('<lowercase word>');
delete from private.blocked_terms where term = '<word>';
```
