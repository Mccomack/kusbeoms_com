# kusbeoms Blog

부산소프트웨어마이스터고등학교 학생 구범준의 개인 블로그

## 실행 방법

### 일반 실행

원클릭 명령어

```bash
pkill -f "node server.js" && cd /Users/dalgsiki/Documents/BSSM/web/main && node server.js
```

- 서버: http://localhost:3000

### Claude Code의 파일 수정 지침

Claude Code는 서버를 실행하지 않고, 사용자가 직접 실행한다

## 기술 스택

- **Backend**: Node.js, Express
- **Database**: MySQL (mysql2)
- **Frontend**: Vanilla HTML/CSS/JS

## 프로젝트 구조

```
main/
├── index.html          # 메인 홈페이지 (최근 글 3개 표시)
├── server.js           # Express 서버 (포트 3000) + 모든 API
├── style.css           # 전체 스타일 (모바일 반응형 포함)
├── mobile.js           # 모바일 NAV 컨트롤러 (햄버거 + 스와이프)
├── package.json        # 의존성 설정
├── intro/
│   ├── index.html      # 소개 페이지
│   └── intro.md        # 소개 콘텐츠 (마크다운, 수정하면 자동 반영)
├── blog/
│   ├── index.html      # 블로그 (CRUD + 댓글 + 폴더 + 좋아요)
│   └── images/         # 업로드된 이미지 저장소
├── profile/            # 로그인·회원가입·계정 관리
├── admin/              # 관리자 대시보드 (관리자 전용)
├── search/             # 검색 (전체 텍스트 검색 + 이스터에그)
├── help/               # 도움말 (Q&A + 버전 기록)
├── info/               # 더 알아보기 (GitHub·Gmail 링크 + 통계 + 개선할 점)
└── images/             # favicon.svg 등 정적 이미지
```

## 주요 기능

### 홈 (index)
- 최신 블로그 글 3개를 카드로 표시
- 소개·블로그·도움말·더 알아보기 바로가기

### 블로그 (blog)
- 글 작성 (텍스트, 부제목, 공백, 이미지, HTML, Markdown, 시간, 지도 블록 지원)
- 글 목록 조회 (카드 형태, 폴더별 필터 탭)
- 글 상세보기 (모달 — 전체화면, 열기/닫기 애니메이션)
  - 글 끝·댓글 끝 두 곳에 닫기 + 맨 위로 버튼 추가
- 글 수정/삭제 (관리자 전용, 통합 에디터 모달)
- 좋아요 기능 — 10% 확률로 +2, ×2 배지 애니메이션
- 링크 공유 (`?post=ID` 파라미터로 직접 연결)
- `.kbfs` 내보내기/불러오기 (에디터 초안을 파일로 저장·복원, 모든 블록 타입 지원)
- 버튼 호버 툴팁 (1초 이상 호버 시 사용법 표시)
- 빈 텍스트/부제목 블록에서 Backspace로 삭제
- 분할 에디터 — 좌측 편집, 우측 실시간 미리보기 (스크롤 동기화)
- 블록 드래그앤드롭으로 순서 변경
- 모바일: 오른쪽 스와이프로 뷰 모달 닫기
- 전체 페이지 스크롤바 숨김 (가로·세로 모두)
- **블록 이동 시스템**:
  - 모든 블록에 ▲▼ 버튼 표시 (focus 상태일 때, 블록 왼쪽 바깥으로 돌출)
  - 방향키(↑↓)로 블록 순서 이동 — 텍스트·부제목·공백·이미지·HTML·시간·지도 전 블록 지원
  - 에디터 외부 클릭 시 focus 해제, 버튼 숨김 및 방향키 비활성
- **이미지 블록**:
  - URL 입력 또는 서버 업로드
  - 클릭으로 focus (빨간 테두리), 재클릭으로 삭제
  - 수정 버튼 — 이미지 우측에 세로로 붙음, focus 해제 시 자동 숨김
  - 수정 클릭 시 이미지 숨기고 입력 UI 표시
- **댓글 시스템**:
  - 비회원: 비밀번호 설정 후 댓글 작성 가능
  - 회원: 사용자명 표시
  - 작성자 본인 또는 관리자가 삭제 가능
- **폴더 관리** (관리자 전용):
  - 폴더 생성·이름 변경·삭제
  - 폴더 삭제 시 소속 글은 미분류로 이동
- **이미지 관리**:
  - Base64 업로드 → SHA-256 해시 파일명으로 저장 (`blog/images/`)
  - 게시물 삭제 시 연결된 이미지 파일 자동 삭제
  - 미사용 이미지 1시간마다 자동 정리
- **음악 시스템**:
  - 글에 음악 파일 첨부 가능 (관리자 전용 업로드)
  - 업로드 시 ITU-R BS.1770 K-weighting 기반 LUFS 정규화 (-14 LUFS) — 곡 간 체감 볼륨 일정하게 유지
  - 오디오 파일은 `blog/audio/`에 SHA-256 해시 파일명으로 저장
  - 커스텀 오디오 플레이어 (오렌지 테마, 재생/일시정지·진행 바·시간 표시·드래그 seek)
  - 모달을 닫아도 헤더 오디오 플레이어에서 계속 재생 (일시정지 상태도 포함), 제목 클릭 시 해당 글로 복귀
  - 모든 페이지 헤더에 오디오 플레이어 연동 — 페이지 이동 시에도 재생 유지 (localStorage 상태 저장)
  - 모바일: 진행 바 생략·시간 표시, 재생 중 kusbeoms 로고 숨김

### 관리자 페이지 (admin)
- 관리자 세션 확인 (비관리자 접근 시 오류 표시)
- 가입자 수, 블로그 글 수, 총 좋아요 수, 서버 가동 시간 표시
- 서버 가동 시간 1초마다 라이브 갱신

### 소개 (intro)
- `intro/intro.md` 파일을 수정하면 소개 페이지에 자동 반영
- 마크다운 전체 문법 지원 (제목, 목록, 인용, 코드블록, 취소선, 링크, 체크박스 등)
- 제목 계층별 들여쓰기 (h1 → h2 +16px → h3 +32px → h4 +48px)
- blockquote: 주황 왼쪽 선 + 배경 + 자동 따옴표(`" "`)
- 코드블록: 다크 배경 (`#1d1d1f`) + 흰 텍스트

### 프로필 (profile)
- 로그인 / 회원가입 (공용키 + 아이디 + 비밀번호)
- 공용키: 아는 사람만 가입할 수 있도록 제한하는 장치
- 로그아웃
- 계정 삭제 (비밀번호 재확인 + 트랜잭션 기반 완전 삭제)
- 관리자인 경우 관리자 페이지 바로가기 표시

### 도움말 (help)
- **Q&A 섹션** — 아코디언 방식, 클릭으로 펼치기/접기 (10개 항목)
- **버전 기록 테이블** — 최신순 내림차순, 안정·준안정·비안정 구분(✓ / - / X)
  - 부모 버전(v4.0, v3.0, v2.4, v2.0, v1.7) 클릭 시 letter suffix 하위 버전 들여쓰기로 토글

### 더 알아보기 (info)
- GitHub / Gmail 대형 카드 (50/50 레이아웃, 인라인 SVG)
- 블로그 글 수, 총 좋아요 수, 서버 가동 시간 통계 (라이브 카운터)
- **개선할 점** 기능:
  - 카드 스택형 목록 (최신순)
  - 관리자: `+ 추가` 버튼 (Ctrl+Enter 제출)
  - 관리자: `✓` 체크 버튼으로 완료 처리 → 휴지통 이동 (슬라이드 아웃 애니메이션)
  - 관리자: 휴지통 토글 — 삭제된 항목 + "N일 후 삭제" 뱃지
  - 관리자: 휴지통에서 영구 삭제 버튼
  - 7일 경과 항목 서버 시작 시 및 1시간마다 자동 영구 삭제

### 검색 (search)
- 제목·부제목·본문·이미지명 전체 텍스트 검색 (`/api/search`)
- 일치 단어 노란 하이라이트 + 앞뒤 70자 스니펫 표시
- 결과 카드 클릭 시 해당 블로그 글로 이동 (`/blog/?post=ID`)
- 프로그레스 바 — 로딩 중 주황 바 채움, 완료 후 1초 대기 → 페이드아웃
- 결과는 프로그레스 바 아래에 즉시 실시간 표시
- `?query=` URL 파라미터로 검색어 공유 가능, 페이지 진입 시 자동 포커스
- 이스터에그 다수 내장 (검색어에 따라 시각 효과 또는 메시지 표시)

### 블록 타입
| 타입 | 설명 |
|------|------|
| 텍스트 | 일반 텍스트 입력, Enter로 새 블록 생성, 빈 상태에서 Backspace로 삭제 |
| 부제목 | 큰 제목 스타일 (밑줄 스타일), 빈 상태에서 Backspace로 삭제 |
| 공백 | 빈 줄 간격 (40px), 클릭으로 focus/삭제 |
| 이미지 | URL 또는 서버 업로드, 클릭으로 focus/삭제, 우측 수정 버튼 |
| HTML | .html 파일 업로드, 게시물에서 iframe으로 렌더링, 클릭으로 focus/삭제 |
| Markdown | Markdown 문법 입력, 게시물에서 HTML로 렌더링 (marked.js) |
| 시간 | 날짜·시간 기록, 블록 간 경과 시간 자동 계산·금색으로 표시 |
| 음악 | 오디오 파일 첨부, 커스텀 플레이어로 재생 |
| 지도 | OpenStreetMap 임베드, 위도·경도 입력 또는 현재 위치 버튼, 호버 시 좌표 툴팁, 클릭으로 focus/삭제 |

모든 블록 공통:
- 방향키(↑↓)로 순서 이동, ▲▼ 버튼 (focus 상태에서 블록 왼쪽에 표시)
- `.kbfs` 내보내기/불러오기 완전 지원

## 반응형 디자인

### 감지 방식
화면 크기(px)가 아닌 **터치 여부**로 감지하므로 데스크탑 브라우저에는 전혀 영향 없음.

| 방법 | 내용 |
|------|------|
| CSS | `@media (hover: none) and (pointer: coarse)` — 호버 불가 + 터치 입력 디바이스 |
| JS | `'ontouchstart' in window` — 터치 이벤트 지원 여부 |

### mobile.js 적용 방법
모든 HTML 파일의 `</body>` 직전에 아래 태그를 추가해야 함:

```html
<script src="/mobile.js"></script>
```

### 모바일 변경사항
| 항목 | 내용 |
|------|------|
| 헤더 색상 | 데스크탑과 동일(`rgba(0,0,0,0.6)` + 블러) — 색 차이 없음 |
| 헤더 높이 | 44px(콘텐츠) + `env(safe-area-inset-top)` — 데스크탑 52px와 유사 |
| 상단 세이프 에어리어 | 노치/다이나믹 아일랜드 → 헤더 배경색으로 채움 |
| 하단 세이프 에어리어 | 홈 인디케이터 → 푸터 색(`#5d5d5f`)으로 채움 |
| NAV | 오른쪽 드로어로 전환, 기본 숨김 |
| NAV 열기 | 화면 오른쪽 30% 영역에서 왼쪽으로 스와이프 **또는** 햄버거(☰) 버튼 |
| NAV 닫기 | 오른쪽 스와이프, 오버레이 클릭, ESC 키 |
| 블로그 카드 | 2열 → 1열 |

## 보안

| 항목 | 내용 |
|------|------|
| 공용키 검증 | 로그인·회원가입 시 SHA-256 해시 비교 (`shared_keys` 테이블) |
| 비밀번호 해싱 | SHA-256 단방향 해시 저장 |
| 세션 관리 | express-session, 24시간 maxAge |
| IP 추적 | 댓글 작성 시 IP 주소 기록 |
| 계정 삭제 트랜잭션 | likes → posts → users 순서 원자적 삭제 |
| 이미지 해싱 | SHA-256 파일명으로 중복 방지 |
| 업로드 권한 | 이미지·오디오 업로드 모두 서버 측 관리자 검증 필수 |
| 관리자 전용 API | 서버 측 `is_admin` 검증 (클라이언트 우회 불가) |

## 백그라운드 작업

서버 시작 시 즉시 실행되고, 이후 1시간마다 반복:

| 작업 | 설명 |
|------|------|
| `cleanupImprovements()` | 삭제된 지 7일 이상 된 개선할 점 항목 영구 삭제 |
| `cleanupUnusedImages()` | `blog/images/`에서 어떤 게시물에도 참조되지 않는 이미지 파일 삭제 |

## API 엔드포인트

### 인증
| 메서드 | 경로 | 설명 |
|--------|------|------|
| GET | /api/session | 세션 확인 (로그인 상태·관리자 여부) |
| POST | /api/login | 로그인 (공용키 + 아이디 + 비밀번호) |
| POST | /api/logout | 로그아웃 |
| POST | /api/register | 회원가입 (공용키 필수, 유저ID 자동 생성) |
| POST | /api/delete-account | 계정 삭제 (비밀번호 재확인, 트랜잭션) |

### 게시물
| 메서드 | 경로 | 설명 |
|--------|------|------|
| GET | /api/posts | 글 목록 조회 (최신순) |
| POST | /api/posts | 글 작성 (관리자) |
| GET | /api/posts/:id | 글 조회 |
| PUT | /api/posts/:id | 글 수정 (관리자) |
| DELETE | /api/posts/:id | 글 삭제 + 이미지 파일 삭제 (관리자) |
| POST | /api/posts/:id/like | 좋아요 +1 (10% 확률 +2) |

### 댓글
| 메서드 | 경로 | 설명 |
|--------|------|------|
| GET | /api/posts/:id/comments | 댓글 목록 조회 |
| POST | /api/posts/:id/comments | 댓글 작성 (비회원 비밀번호 지원) |
| DELETE | /api/comments/:commentId | 댓글 삭제 (관리자·작성자·비밀번호) |

### 폴더
| 메서드 | 경로 | 설명 |
|--------|------|------|
| GET | /api/folders | 폴더 목록 조회 |
| POST | /api/folders | 폴더 생성 (관리자) |
| PUT | /api/folders/:id | 폴더명 수정 (관리자) |
| DELETE | /api/folders/:id | 폴더 삭제 (관리자, 소속 글은 미분류로) |

### 검색 및 통계
| 메서드 | 경로 | 설명 |
|--------|------|------|
| GET | /api/search | 전체 텍스트 검색 (`?q=검색어`, 최대 30건) |
| GET | /api/stats | 공개 통계 (글 수, 좋아요, 서버 가동 시간) |
| GET | /api/admin/stats | 관리자 통계 (가입자 수 포함) |

### 콘텐츠
| 메서드 | 경로 | 설명 |
|--------|------|------|
| GET | /api/intro | intro/intro.md 내용 반환 |
| POST | /api/upload-image | 이미지 업로드 (Base64 → SHA-256 파일명, 관리자) |
| POST | /api/upload-audio | 오디오 업로드 (Base64 → LUFS 정규화 → SHA-256 파일명, 관리자) |
| POST | /api/upload-audio-chunk | 오디오 청크 분할 업로드 (nginx 1MB 제한 우회) |
| POST | /api/upload-audio-finalize | 청크 업로드 최종화 |
| POST | /api/cleanup-images | 미사용 이미지 즉시 정리 |

### 개선할 점
| 메서드 | 경로 | 설명 |
|--------|------|------|
| GET | /api/improvements | 활성 목록 조회 |
| POST | /api/improvements | 항목 추가 (관리자) |
| PUT | /api/improvements/:id/check | 완료 처리 → 휴지통 이동 (관리자) |
| GET | /api/improvements/trash | 휴지통 목록 조회 (관리자) |
| DELETE | /api/improvements/:id | 영구 삭제 (관리자) |

## CSS 캐시 무효화

`style.css`를 수정한 뒤 변경사항이 브라우저에 반영되지 않으면 8개 HTML 파일의 CSS 링크 버전 번호를 올린다:

```bash
# 현재 버전 확인
grep -r "style.css?v=" *.html **/index.html

# 일괄 변경 (예: v=40 → v=41)
sed -i 's/style\.css?v=40/style.css?v=41/g' index.html blog/index.html help/index.html info/index.html intro/index.html profile/index.html search/index.html admin/index.html
```

현재 버전: **v=40**

## 버전 기록 추가 방법

새 버전을 배포했을 때 `help/index.html`의 버전 테이블에 행을 추가한다.
테이블은 최신 버전이 맨 위에 오도록 내림차순으로 작성한다.

### 현재 버전 뱃지
최신(현재) 버전의 `<td>` 버전명 뒤에 아래 `<span>`을 붙인다:
```html
<span style="background:#e67e22;color:#fff;font-size:11px;padding:2px 6px;border-radius:8px;font-weight:500;">현재</span>
```
이전 버전에서는 이 `<span>`을 제거한다.

### 행(row) 형식
```html
<tr style="border-bottom:1px solid #eee;">
    <td style="padding:10px 8px; white-space:nowrap; font-weight:600;">vX.Y</td>
    <td style="padding:10px 8px;">변경 사항 설명</td>
    <!-- 안정 버전이면 ✓, 아니면 — -->
    <td style="padding:10px 8px; text-align:center; color:#27ae60; font-size:16px;">✓</td>
</tr>
```
비안정(debug 등) 버전의 세 번째 `<td>`:
```html
<td style="padding:10px 8px; text-align:center; color:#ccc;">—</td>
```

### 변경 사항 작성 규칙
변경 사항 설명이 없으면 `git show <hash> --stat` 으로 변경된 파일을 확인해 자동으로 채운다. 빈칸으로 두지 않는다.

### 안정 버전 판단 기준
| 기호 | 의미 | 조건 |
|------|------|------|
| ✓ | 안정 버전 | 커밋 메시지에 `stable` 명시 |
| - | 준안정 버전 | letter suffix 없고 `stable`도 없음 |
| X | 비안정 | 버전 끝에 `a` `b` `c` 등 letter suffix 있음 |

비안정 버전의 세 번째 `<td>`는 `color:#ccc`에 `X`, 준안정은 `color:#888`에 `-`를 사용한다.

## 데이터베이스

- 데이터베이스명: `kusbeoms_blog`

| 테이블 | 주요 컬럼 | 비고 |
|--------|-----------|------|
| users | id (16자 랜덤), username, password (SHA-256), is_admin | 서버 시작 전 수동 생성 |
| posts | id, user_id, title, subtitle, content, script_content, image_path, likes, folder_id, created_at, updated_at | 서버 시작 전 수동 생성 |
| shared_keys | id, key_hash | 공용키 SHA-256 해시 저장, 수동 생성 |
| likes | post_id | 서버 시작 전 수동 생성 |
| comments | id, post_id, user_id, content, ip_address, session_id, password, created_at | 서버 자동 생성 |
| improvements | id, content, created_at, deleted_at (NULL = 활성, 값 있음 = 휴지통) | 서버 자동 생성 |
| folders | id, name, created_at | 서버 자동 생성 |
