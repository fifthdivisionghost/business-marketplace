\getenv app_password POSTGRES_APP_PASSWORD
\getenv db_name POSTGRES_DB
CREATE ROLE marketplace_app LOGIN PASSWORD :'app_password';
REVOKE CONNECT ON DATABASE :"db_name" FROM PUBLIC;
GRANT CONNECT ON DATABASE :"db_name" TO marketplace_app;
