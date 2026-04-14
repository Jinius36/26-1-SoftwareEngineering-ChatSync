# 26-1-SoftwareEngineering-ChatSync

26-1 소프트웨어공학 협업툴 제작 실습 레포지토리.

---

## 프로젝트 소개

모듈형 앱 셸(App Shell) 위에 카카오톡 스타일의 실시간 채팅 기능을 구현한 확장 가능한 웹 애플리케이션입니다.

## 스택

- **Frontend:** React + Vite + Tailwind CSS + Zustand + React Router
- **Backend:** Node.js + Express + SQLite + JWT
- **Realtime:** Socket.io

## 구조

```
backend/   — Express REST API + Socket.io 서버
frontend/  — React 클라이언트 (모바일 우선 탭 기반 UI)
CLAUDE.md  — 협업 컨텍스트 가이드 (AI 어시스턴트 포함 모든 기여자 필독)
```

## 기능

- JWT 인증 (회원가입 / 로그인 / 프로필 편집 / 비밀번호 변경 / 계정 삭제)
- 친구 탭: 친구 추가·삭제·검색, 온라인 상태 실시간 표시, 프로필 모달
- 채팅 탭: 1:1 · 그룹 채팅, 실시간 메시지, 안 읽은 뱃지, 읽음 '1', 메시지 그룹화
- 설정 탭: 다크/라이트 모드, 비밀번호 변경, 계정 탈퇴

## 실행

```bash
# Backend (http://localhost:4000)
cd backend && npm install && cp .env.example .env && npm run dev

# Frontend (http://localhost:5173)
cd frontend && npm install && npm run dev
```

## 새 기능 모듈 추가

1. `frontend/src/features/<기능>/` 에 컴포넌트 작성
2. `frontend/src/config/tabs.config.js` 에 한 줄 추가
3. `backend/src/routes/<기능>.js` 작성 후 `server.js` 에 마운트

자세한 규칙은 **CLAUDE.md** 참조.
