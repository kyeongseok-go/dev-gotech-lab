# 유튜브 업로드

영상 한 편을 검사하고 올립니다. 올릴 수만 있는 권한(`youtube.upload`)만 쓰므로 채널의 다른 영상을 읽거나 지우지 못합니다.

## 처음 한 번 준비하기 (사람이 직접)

1. [Google Cloud Console](https://console.cloud.google.com/)에서 프로젝트를 만들고 **YouTube Data API v3**를 켭니다.
2. OAuth 동의 화면을 만들 때 대상(Audience)을 **개인(Personal)**으로 고릅니다. 올릴 채널의 구글 계정으로 만들어야 합니다. 이 종류는 앱을 만든 계정 하나만 로그인할 수 있습니다.
3. 사용자 인증 정보에서 **데스크톱 앱** 종류의 OAuth 클라이언트를 만들고 JSON을 내려받습니다.
4. `mkdir -p -m 700 ~/.config/gotechy/youtube`를 실행하고, 받은 파일을 그 안에 `client_secret.json`이라는 이름으로 옮깁니다. 저장소에는 넣지 않습니다.
5. `uv run scripts/youtube-upload/upload.py auth`를 실행하고 브라우저에서 로그인합니다.

[개인 종류는](https://support.google.com/cloud/answer/15549945) 구글 검증을 받지 않아도 되고, 로그인이 7일 뒤 만료되지 않습니다. 앱을 처음 설정할 때만 고를 수 있고 나중에 바꿀 수 없습니다. "외부"로 이미 만들었다면 새 프로젝트에서 다시 시작하세요. "외부"의 "테스트" 상태는 [로그인이 7일 뒤 만료](https://developers.google.com/identity/protocols/oauth2#expiration)되어 매일 자동으로 올리는 데 맞지 않습니다.

채널이 브랜드 계정에 묶여 있어도 개인 종류로 되는지는 아직 확인하지 못했습니다.

## 올리기

영상 옆에 `video.json`을 둡니다.

```json
{
  "video": "renders/skydive-explained.mp4",
  "title": "AI는 내 컴퓨터를 어떻게 클릭할까?",
  "description": "글 전체: https://…",
  "tags": ["AI", "컴퓨터 조작"],
  "privacy": "private",
  "synthetic": false
}
```

```bash
uv run scripts/youtube-upload/upload.py upload video.json        # 검사만
uv run scripts/youtube-upload/upload.py upload video.json --go   # 실제로 올리기
```

- `privacy`를 적지 않으면 **비공개**로 올립니다. 유튜브 API는 이 값이 없으면 공개로 올리고, 인증받지 않은 프로젝트의 영상도 [비공개로 묶어 두지 않습니다](https://developers.google.com/youtube/data/reference/rest/v3/videos). 그래서 항상 값을 보냅니다.
- `synthetic`은 실제처럼 보이는 합성 장면이 있을 때 `true`로 적습니다. 자기 목소리를 복제한 해설은 유튜브가 [표시하지 않아도 되는 예](https://support.google.com/youtube/answer/14328491)로 듭니다.
- 올린 영상은 `~/.config/gotechy/youtube/uploads.json`에 남습니다. 같은 파일은 `--again` 없이는 다시 올리지 않습니다. 올리다가 끊긴 영상도 스튜디오에서 확인하기 전에는 다시 올리지 않습니다.
- 하루 한도는 프로젝트당 [100편](https://developers.google.com/youtube/data/reference/rest/v3/videos/insert)입니다.
- 쇼츠의 대표 이미지는 유튜브가 영상 처리를 끝낸 뒤에 답니다: `upload.py thumbnail 영상ID 그림.jpg`

## 시험

```bash
cd scripts/youtube-upload
uv run --no-project --with pytest --with google-api-python-client --with google-auth-oauthlib pytest -q
```
