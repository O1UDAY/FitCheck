-- Reset links are never kept. Any that were stored earlier are removed here.
update outbox set body = '' where body like '%/reset?token=%';
