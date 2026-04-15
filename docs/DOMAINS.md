# 도메인 계약 명세

각 feature 모듈의 공개 계약(테이블, Server Actions, Realtime 이벤트)을 정의합니다.  
**변경 시 PR에서 이 파일도 함께 업데이트하세요.**

---

## auth
| 항목 | 값 |
|------|----|
| 테이블 | `user_profiles` |
| 공개 Actions | `loginWithMagicLink`, `loginWithGoogle`, `logout`, `updateProfile` |
| 공개 Queries | `getSession`, `getProfile`, `getMyProfile` |
| 이벤트 | — |
| 비고 | `loginWithMagicLink`는 `next` 파라미터를 받아 로그인 후 해당 경로로 리다이렉트 |

---

## workspace
| 항목 | 값 |
|------|----|
| 테이블 | `workspaces`, `workspace_members`, `workspace_invites` |
| 공개 Actions | `createWorkspace`, `createInvite`, `joinViaInvite`, `recordVisit`, `deleteWorkspace` |
| 공개 Queries | `getMyWorkspaces`, `getWorkspaceBySlug`, `getChannelsForSidebar`, `getWorkspaceByInviteToken`, `getMyRoleInWorkspace` |
| DB RPC | `create_workspace_with_defaults`, `get_workspace_by_invite_token`, `join_workspace_via_invite`, `record_workspace_visit`, `delete_workspace` |
| 이벤트 | — |
| 비고 | `getMyWorkspaces`는 `last_visited_at DESC NULLS LAST` 정렬. `getChannelsForSidebar`·`getMyWorkspaces` 모두 2단계 쿼리 (PostgREST double-FK 중복 행 회피) |

### workspace Actions 상세
| Action | 권한 | 설명 |
|--------|------|------|
| `createWorkspace(formData)` | 로그인 | 워크스페이스·#general 채널·owner 멤버십 원자적 생성 |
| `createInvite(workspaceId)` | owner/admin | 초대 토큰 생성 (7일 만료) |
| `joinViaInvite(token)` | 로그인 | 토큰 검증 후 워크스페이스·#general 자동 가입 |
| `recordVisit(workspaceId)` | 로그인 | `last_visited_at` 갱신 (마운트 시 자동 호출) |
| `deleteWorkspace(workspaceId)` | owner | 하드 삭제 (channels/messages/reactions cascade) |

---

## channels
| 항목 | 값 |
|------|----|
| 테이블 | `channels`, `channel_members` |
| 공개 Actions | `createChannel`, `joinChannel`, `archiveChannel` |
| 이벤트 | `new_channel` (WorkspaceEventsContext Broadcast) |

---

## messages
| 항목 | 값 |
|------|----|
| 테이블 | `messages`, `reactions`, `mentions` |
| 공개 Actions | `sendMessage`, `sendThreadReply`, `editMessage`, `deleteMessage`, `toggleReaction` |
| 공개 Queries | `getMessages` |
| 이벤트 (Broadcast) | `new_message`, `reaction_toggle` (채널), `new_reply`, `reaction_toggle` (스레드) |
| 비고 | 리액션은 DB action + Broadcast 발신 두 단계로 실시간 동기화 |

### Realtime Broadcast 이벤트
| 채널 토픽 | 이벤트 | 페이로드 | 발신 시점 |
|-----------|--------|----------|-----------|
| `channel:{channelId}` | `new_message` | `MessageWithProfile` | 채널 메시지 전송 후 (files 포함) |
| `channel:{channelId}` | `reaction_toggle` | `{ messageId, emoji, userId }` | 채널 메시지 리액션 토글 후 |
| `thread:{parentId}` | `new_reply` | `MessageWithProfile` | 스레드 답글 전송 후 |
| `thread:{parentId}` | `reaction_toggle` | `{ messageId, emoji, userId }` | 스레드 답글 리액션 토글 후 |
| `workspace:{workspaceId}` | `new_message` | `{ channelId, senderId }` | 채널 메시지 전송 후 (unread 배지용) |
| `workspace:{workspaceId}` | `new_channel` | `ChannelSummary` | 새 채널 생성 후 |
| `workspace:{workspaceId}` | `new_dm` | `{}` | 첫 DM 전송 후 |

---

## files
| 항목 | 값 |
|------|----|
| 테이블 | `files` |
| Storage 버킷 | `attachments` (public, 50 MiB 제한) |
| 공개 Actions | `insertFileRecords` |
| 클라이언트 유틸 | `uploadFilesToStorage`, `getPublicUrl`, `formatFileSize` |
| 이벤트 | — |
| 비고 | 파일 자체는 클라이언트 → Storage 직접 업로드. Server Action은 메타데이터만 저장. 이미지는 공개 URL로 인라인 표시 |

---

## search
| 항목 | 값 |
|------|----|
| 테이블 | `messages` (tsvector 인덱스) |
| DB RPC | `search_messages` |
| 공개 Queries | `searchMessages` |
| 이벤트 | — |
| 비고 | `to_tsvector('simple', body->>'text')` generated column 기반. `in:`, `from:` 필터 지원 |

---

## notifications
| 항목 | 값 |
|------|----|
| 테이블 | `mentions`, `channel_members.last_read_at` |
| 공개 Actions | `markChannelRead` |
| 이벤트 | `new_message` (WorkspaceEventsContext — unread 카운트 증가) |
| 비고 | unread 배지는 Broadcast 기반 클라이언트 로컬 카운터. 채널 진입 시 `last_read_at` 갱신 |
