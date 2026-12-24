# Connect Google Drive (optional) · [Português](drive.pt-BR.md)

Use your own Google key: nothing goes through anyone else.

1. In [Google Cloud](https://console.cloud.google.com/projectcreate), create a project.
2. Enable the [Drive API](https://console.cloud.google.com/apis/library/drive.googleapis.com).
3. Fill in [branding](https://console.cloud.google.com/auth/overview) and publish the app, so the connection does not expire every 7 days.
4. Create a [desktop client](https://console.cloud.google.com/auth/clients) and download the JSON file. Keep it private.
5. Save it on the phone as `~/drive-cliente.json` and run `bash ~/ligar-json.sh` (both scripts from `termux/` in the home folder).

The phone copy of the JSON file is deleted when the script ends.
