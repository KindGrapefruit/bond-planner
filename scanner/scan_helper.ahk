; ◇ scan_helper.ahk : 인벤토리 스캐너 보조 — 게임 리스트를 휠로 조금씩 내리며 멈춰 주는 스크립트 (AutoHotkey v1, 선택 기능)
; v0.1: 테스트용. 웹 페이지(index.html)는 "화면이 멈추면 자동 캡처"이므로 서로 통신하지 않음.
;   F10 = 시작/중지, Ctrl+F10 = 종료. 브라우저에서 게임 창 공유를 켠 뒤 F10.
;   순서: 게임 창 활성화 → 리스트 맨 위로(휠 위) → [커서를 리스트 밖으로 빼고 대기 = 캡처] →
;         [가로 2/3 지점에서 휠 아래 → 커서 빼고 대기] 반복 → 휠을 내려도 리스트가 안 바뀌면 끝.
;   커서를 매번 리스트 밖으로 빼므로 캡처에 커서가 칸을 가리지 않음(Chrome은 공유 화면에 커서를 그림).
;   단축키는 Cafe(F7~F9·F12)·총력전(F4~F6·F8)·조력자(F3·F4)와 겹치지 않게 F10.
; v0.2: 맨 위에서도 계속 올리던 문제(탄성 스크롤 튕김 중 비교 + 느린 PixelGetColor)·올리는 중 웹이 캡처하던 문제 수정.
;   화면을 BitBlt로 한 번에 읽고, 멈출 때까지 기다린 뒤 비교. 맨 위로는 휠을 한꺼번에(15칸) 굴려 멈춤이 짧게.
; v0.3: v0.2 시험(14장 → 묶음 10): 스크롤바 위치로 재 보니 휠 2칸 = 약 8.4행 > 화면 약 7행 → Notch 1, 대기 3.5초.
;   위·아래 끝에서 한 번 더 굴리는 것은 "도착 확인"용(굴려도 안 바뀌면 끝)이라 정상 동작.
; v0.4: 시작 때 필터 자동 설정(소모품 + 선물). 창 비율(4:3·16:9)로 좌표 선택 → 필터 버튼 → 전체 초기화 → 소모품 → 선물 → 확인.
;   단계마다 화면 색으로 확인(확인 버튼 하늘색 면, 체크 표시), 어긋나면 스크롤하지 않고 멈춤. 판정값은 사용자 캡처 5장 + 옛 샘플 11장으로 검증.
; v0.5: v0.4 시험 — 4:3은 5장 1묶음 전부 정답, 16:9는 2묶음. 휠 1칸 = 4행인데 16:9 화면은 약 4.7행 → 16:9만 반 칸(60).
; v0.6: 반 칸도 게임은 4행으로 처리(7장 3묶음) → 16:9는 리스트를 마우스로 2.5행만큼 끌어 올림(끈 뒤 멈췄다 놓아 관성 없앰).
; v0.7: 끝까지 내리면 스스로 종료(배포용 exe 대비). 중간에 멈춘 경우(필터 확인 실패·F10 중지 등)는 남겨 둠.
; v0.8: 선물 플래너 연결 — ① 실행하면 2초 뒤 스캔을 바로 시작(F10 = 취소/중지/다시 시작, 예전엔 F10을 눌러야 시작)
;       ② exe는 실행할 때 주소 ba-gift-scan:// 를 현재 사용자(HKCU)에 등록 → 다음부터 웹의 「자동」 버튼이 exe를 부를 수 있음
;       ③ 자동 시작이라 엉뚱한 화면을 누르지 않게, 필터를 누르기 전에 아이템 화면인지 색으로 확인
; v0.9: ① 관리자 권한은 필요할 때만 요청 — 게임이 이 스크립트보다 높은 권한일 때, 권한을 읽지 못했을 때, 관리자 권한으로 남아 있는 이전 실행을 못 닫을 때
;       ② 16:9 끌기 위치를 아이템 위(가로 2/3)에서 목록 오른쪽 여백(가로 0.963)으로 → 끌기가 클릭으로 처리돼도 눌릴 아이템이 없음. 여백에서 안 움직이면 예전 위치로 한 번 더
; v0.10: v0.9 시험(16:9) — 끌기 2번 만에 끝남. 오른쪽 여백(0.963)은 스크롤 막대의 눌림 영역이라 목록이 아니라 막대가 끌림
;       (막대 중심이 커서를 놓은 높이로 약 4.5행 점프 → 두 번째 끌기는 같은 높이라 안 움직임 → 끝으로 판단). → 막대가 없는 왼쪽 여백(0.533)으로
; v0.36: 선물도 필터를 맞춘 뒤 휠로 맨 위로 올리던 단계를 뺌(사용자 확인 12-27: 필터를 초기화하고 다시 체크하면 목록이 맨 위로 감). 필터를 못 맞추는 화면 비율에서만 휠로 올림.
; v0.35: 띠 문구를 웹에서 바꿀 수 있게(사용자 목표: exe를 다시 받을 일 최소화). 문구마다 이름표를 붙이고, 스캐너 창 제목에 그 이름표의 글이 실려 오면 바꿔 띄움(WebRead). 안 오면 지금 문구 그대로
; v0.34: 띠의 "N명 넘김" → "N명 확인"(사용자 요청). 스캐너가 읽은 뒤에만 오르는 숫자라 뜻도 맞음. 동작은 그대로
; v0.33: 학생 스캔 때 띠의 "N명 넘김"을 5명마다 → 1명마다(사용자 요청). 띠를 그리는 동안 다음 학생으로 넘기기가 늦어지지 않게, 키를 누른 뒤 게임이 넘어가는 사이에 그림
; v0.32: 학생 스캔은 게임 화면 폭이 1200보다 작으면 시작할 때 1280으로 키우고, 끝나거나 멈추거나 종료되면 원래 크기·위치로 되돌림(사용자 요청). 폭 818에서 28명만 읽고 31명을 못 읽었음
;       크기는 게임이 있는 모니터의 작업 영역 안에서 비율을 지켜 정함(WinFit). 제목 표시줄은 그대로 둠. 1000도 안 되면 틀린 랭크를 읽을 수 있어 시작하지 않음. 선물 스캔은 그대로
; v0.31: ① 학생 목록에 돋보기 검색이 걸려 있으면(돋보기 버튼이 파란색) 검색 칸의 X를 눌러 해제(사용자 요청). 검색 중에는 카드가 조금 내려가므로 첫 학생을 누르는 자리를 두 경우 모두 카드 안에 드는 곳으로
;       ② 상세 화면에서 목록으로 나온 직후에는 화면 전환 중이라 필터 버튼이 눌리지 않았음(사용자 확인: 두 번째에 눌림) → 목록이 멈춘 뒤 1초 더 기다림(BackMs). 그래도 안 열리면 3초 대신 2초 뒤에 다시
; v0.30: 파일 이름 scroll_helper → scan_helper(사용자 요청: 학생 스캔도 하므로 스크롤만 하는 프로그램이 아님). 동작은 v0.29와 같음. 웹의 받기 이름·주소, sync_scanner.ps1도 함께 바꿈
; v0.29: 학생 목록을 휠로 맨 위로 올리던 단계를 뺌(사용자 확인: 필터를 초기화하면 걸린 필터가 없어도 바로 맨 위로 감). 휠의 튕김이 끝나기 전에 첫 학생을 눌러 클릭이 먹지 않고,
;       튕기는 중에 빈 곳을 누르면 목록이 빈 자리에 멈춰 버렸음(게임 버그). 누르기 전에 목록이 멈췄는지도 확인
; v0.28: ① 학생 스캔을 학생 목록에서 시작(사용자 요청) — 목록 화면 확인 → All 탭 → 필터 전체 초기화 → 맨 위로 → 왼쪽 맨 위 학생 누름 → 넘기기(Student_Open)
;       상세 화면이 열려 있으면 목록으로 나가서 시작. 두 명 이상 읽은 뒤 멈췄다 이어 하는 경우만 보던 학생부터. 돋보기 검색은 필터 초기화로 풀리지 않음(사용자 확인) → 안내만(v0.31에서 자동 해제)
;       ② 스캔 중 CapsLock 알림이 계속 뜨던 문제 — Send가 켜져 있는 CapsLock을 매번 껐다 켬 → SetStoreCapsLockMode, Off(CapsLock 상태를 바꾸지 않음)
; v0.27: 학생 스캔 합침(사용자 결정) — 학생 스캐너(student.html)가 열려 있으면 필터·스크롤 대신 학생 상세 화면을 → 키로 넘김(Student_Run). 어느 쪽인지는 시작할 때 정함(StudentMode)
;       선물 스캔의 순서와 조정값은 그대로
; v0.26: 스캔 도중 F10·Ctrl+F10으로 멈추면 스캐너 창을 앞으로 가져오고 종료(Stopped·ToScanner). 웹은 중단을 알 길이 없어 7초 넘게 "읽고 있어요"라고 했음 → 웹 v0.13이 창이 선택되는 것을 보고 바로 중단 처리
;       다시 시작은 스캐너의 「다시 스캔」으로만(예전: F10. 웹이 이미 끝낸 뒤면 헛돌았음). 게임 창을 벗어나 멈춘 경우는 창을 가져오지 않고 종료만
; v0.25: 목록을 끄는 도중 종료되면(Ctrl+F10, 새로 실행한 같은 스크립트가 닫을 때) 마우스 왼쪽 버튼이 눌린 채 남던 문제 — 종료할 때 버튼을 뗌(OnExit → ReleaseDrag)
; v0.24: 필터를 설정하는 동안과 목록을 끌거나 휠을 굴리는 동안 사용자의 마우스 이동·버튼·휠을 막음(LockMouse). 커서를 옮기고 0.08초 뒤에 누르는데, 그 사이 마우스를 건드리면 빗나가 멈췄음(사용자 요청)
;       스크립트가 만든 입력은 통과. F10은 그대로 동작하고, 끝나거나 멈추거나 종료되면 풀림. 화면 확인이 어긋나면 바로 멈추지 않고 한 번 더 시도
; v0.23: 말하는 띠(사용자 요청) — 큰 글씨 = 캐릭터 대사(두 줄까지, 한 글자씩), 작은 글씨 = 진행 상황·조작 안내. 글자 출력은 타이머(BandType)라 스캔 순서와 대기 시간은 그대로
;       대사가 같으면 다시 출력하지 않고 작은 글씨만 바꿈(화면 번호). 두 줄이 들어가게 띠를 폭 0.43 → 0.47, 높이 0.074 → 0.084로
; v0.22: 띠의 큰 글씨를 캐릭터 말투로(Say). 어느 창을 보며 진행하는지 알 수 없어 플래너·스캐너·띠 세 곳 모두에서 안내하기로 함(사용자 결정)
; v0.21: 안내 띠 오른쪽 끝에 테마 캐릭터(사용자 요청). 머리가 띠 위로 게임 폭의 3%까지 솟음(위쪽 AP 숫자 아래까지). 표정: 시작 start · 진행 process2 · 중지/확인 필요 process1 · 완료 comp
;       그림(images\band\<테마>_<표정>.png, 스캐너 images\char의 위쪽 600px을 높이 260으로)은 exe 안에 넣고 메모리에서 바로 읽음(파일을 풀지 않음). 못 읽으면 캐릭터 없이 띠만 나옴
; v0.20: ① F10 수정 — 중지는 "요청"만 하고 지금 동작(끌기 약 1초·필터 약 2초)이 끝나야 멈추는데, 그 사이 다시 누르면 새 스캔이 겹쳐 시작됐음(필터부터 다시, 겹치면 F10이 무시되기도 함)
;       → 스캔이 실제로 도는 중인지(Busy)를 따로 두고, 도는 동안의 F10은 항상 중지. 끌기·필터 도중에도 바로 멈춤. 누르고 있을 때의 반복 입력은 무시. 스캔은 F10이 아니라 타이머(ScanStart)에서 실행
;       ② 띠 왼쪽 색 막대 제거(사용자 요청). 완료·확인 필요 색 구분도 함께 없어짐(글자로 구분)
; v0.19: 안내 띠 — ① 색을 플래너 테마(Arona 파랑·Plana 보라)에 맞춤(스캐너 창 제목 끝의 "· Plana"로 구분, BandSetTone) ② 게임 창 왼쪽 끝에서 오른쪽으로 빠르게 미끄러져 나타남
;       ③ 띠의 버전 글자 제거(사용자 요청). 버전은 exe 속성 → 자세히에서 확인
; v0.18: 진행 안내를 화면 구석 툴팁 대신 게임 창 왼쪽 위 안내 띠로(Band). 모니터가 하나거나 게임이 전체화면이면 게임이 플래너·스캐너 안내를 가림
;       자리는 화면 색을 읽는 곳(목록·필터 버튼·체크 표시·확인 버튼)과 스캐너가 보는 「아이템」 제목을 피함. 클릭은 게임으로 통과, 포커스 안 가져감
; v0.17: 브라우저 확인 창에 나오는 이름을 "URL:BA Gift Scan" → "BlueArchive 스캔 보조 프로그램"으로(등록 이름 + exe 설명). 스캐너 안내의 이름과 맞출 것
; v0.16: 스캐너 창이 없으면 안내만 띄우고 바로 종료(실수로 켠 exe가 백그라운드에 남지 않게, 주소 등록도 안 함). 멈춰 있거나 스캔 중일 때 스캐너 창이 닫혀도 종료
; v0.15: 실행하면 최소화된 플래너·스캐너를 되살리고 앞에서부터 게임 → 스캐너 → 플래너 순서로 정리(ArrangeWins). exe를 켜려고 바탕화면을 띄우면 창이 모두 내려가 헷갈렸음. 위치·크기는 바꾸지 않음
; v0.14: 스캐너 창 제목이 "BlueArchive 인벤토리 스캐너"로 바뀌어 FindDone이 찾는 글자도 맞춤
; v0.13: 끝날 때 비프음 제거 — 플래너 완료 화면의 효과음(SE_DONE)과 겹침
; v0.12: 스캔이 끝나면 결과 창(플래너, 확인이 필요하면 스캐너)을 앞으로 가져오고 종료. 웹이 막대로 끝을 알아보면(웹 v0.8) 창 제목이 바뀌므로 그걸 보고 바로 끝냄(FindDone·Finish)
; v0.11: 캡처 대기 3.5초 고정 → "리스트가 마지막으로 바뀐 뒤 1.5초"(WaitCapture). 웹 v0.7이 0.2초마다 확인해 멈춘 뒤 최대 0.8초에 캡처(실측)하므로 줄임.
;       게임을 켠 뒤 첫 스캔처럼 칸이 늦게 그려지면 그때부터 다시 1.5초를 기다림
;@Ahk2Exe-SetDescription BlueArchive 스캔 보조 프로그램
;@Ahk2Exe-SetVersion 0.36.0.0
;@Ahk2Exe-AddResource *10 images\band\arona_start.png, ARONA_START
;@Ahk2Exe-AddResource *10 images\band\arona_process1.png, ARONA_PROCESS1
;@Ahk2Exe-AddResource *10 images\band\arona_process2.png, ARONA_PROCESS2
;@Ahk2Exe-AddResource *10 images\band\arona_comp.png, ARONA_COMP
;@Ahk2Exe-AddResource *10 images\band\plana_start.png, PLANA_START
;@Ahk2Exe-AddResource *10 images\band\plana_process1.png, PLANA_PROCESS1
;@Ahk2Exe-AddResource *10 images\band\plana_process2.png, PLANA_PROCESS2
;@Ahk2Exe-AddResource *10 images\band\plana_comp.png, PLANA_COMP
#NoEnv
#SingleInstance Off   ; v0.8: Force → Off. 웹이 부른 일반 권한 프로세스는 남아 있는 관리자 권한 프로세스를 못 닫아 오류 창이 뜸 → 아래에서 직접 닫음(v0.9: 못 닫으면 관리자 권한으로 다시 실행)
#MaxThreadsPerHotkey 2   ; 진행 중에 F10을 다시 눌러 중지할 수 있게(기본 1이면 두 번째 입력이 무시됨)
SetWorkingDir %A_ScriptDir%
CoordMode, Mouse, Screen
CoordMode, Pixel, Screen
CoordMode, ToolTip, Screen
SetDefaultMouseSpeed, 0
SetMouseDelay, 1
SetStoreCapsLockMode, Off   ; v0.28: 켜 두면 Send마다 CapsLock을 껐다 켜서 한글 입력기가 알림을 띄움(Cafe 2026-08-21과 같은 문제). 보내는 키가 방향키·휠뿐이라 꺼도 됨

; v0.27: 선물 스캔인지 학생 스캔인지. 웹이 부르면 주소(ba-gift-scan://student)로, 직접 실행하면 열려 있는 스캐너 창으로 정함. 둘 다 열려 있으면 위에 있는 창
Global StudentMode := false
If InStr(A_Args[1], "student")
    StudentMode := true
Else If (A_Args[1] = "" && (StuWin := WinExist("BlueArchive 학생 스캐너"))) {
    StudentMode := true
    If (GiftWin := ScannerWin(true)) {
        WinGet, Tops, List
        Loop, %Tops% {
            If (Tops%A_Index% = StuWin || Tops%A_Index% = GiftWin) {
                StudentMode := (Tops%A_Index% = StuWin)
                Break
            }
        }
    }
}

; v0.16: 단독 실행 막기. 첫 실행은 사용자가 직접 켜므로 실행 방법이 아니라 스캐너 창이 있는지로 판단
If !ScannerWin() {
    MsgBox, 262208, BlueArchive 스캔 보조 프로그램, 선물 플래너의 「선물 스캔」·「학생 스캔」에서 쓰는 보조 프로그램입니다.`n스캐너 창이 열려 있지 않아 종료합니다., 10
    ExitApp
}

; v0.8: 웹(ba-gift-scan://)에서 부를 수 있게 이 exe를 주소에 연결. 실행할 때마다 다시 써서 exe를 옮겨도 마지막 위치를 따라감
;       받은 주소의 내용은 쓰지 않음(무엇으로 불러도 하는 일은 스캔 시작뿐). v0.27: 선물·학생 중 어느 쪽인지 고르는 데만 씀
If (A_IsCompiled) {
    RegWrite, REG_SZ, HKCU, Software\Classes\ba-gift-scan, , BlueArchive 스캔 보조 프로그램
    RegWrite, REG_SZ, HKCU, Software\Classes\ba-gift-scan, URL Protocol
    RegWrite, REG_SZ, HKCU, Software\Classes\ba-gift-scan\shell\open\command, , "%A_ScriptFullPath%" "`%1"
}

; v0.8: 먼저 떠 있던 같은 스크립트(중간에 멈춰 남아 있는 것)를 닫음 — #SingleInstance Off 대신
DetectHiddenWindows, On
WinGet, OldWin, List, %A_ScriptFullPath% ahk_class AutoHotkey
Loop, %OldWin% {
    If (OldWin%A_Index% = A_ScriptHwnd)
        Continue
    WinClose, % "ahk_id " OldWin%A_Index%
    WinWaitClose, % "ahk_id " OldWin%A_Index%, , 2
    If (ErrorLevel && !A_IsAdmin)   ; v0.9: 관리자 권한으로 남아 있는 이전 실행은 일반 권한으로 못 닫음(F10도 겹침)
        RunAsAdmin()
}
DetectHiddenWindows, Off

; ── 조정값 ──
Global Notch    := 1      ; 한 번에 내릴 휠 칸 수. 캡처가 "묶음"으로 나뉘면 줄이고, 겹침이 너무 많으면 늘림
                          ; v0.3: 2 → 1. 필터 끈 전체 목록(약 114행)에서 2칸 = 약 8.4행인데 화면엔 약 7행 → 겹침 없음(14장 → 묶음 10)
Global WaitMs   := 1500   ; 리스트가 마지막으로 바뀐 뒤 대기(ms). v0.11: 3500 → 1500. 아래는 예전 값의 이유 — 휠 뒤 대기(ms). 웹이 "멈춤"을 두 번 확인해야 캡처(브라우저가 뒤에 있으면 표본이 1초 간격 → 최대 약 3초)
                          ; v0.3: 2500 → 3500. 2.5초는 경계값이라 맨 위 첫 화면 캡처가 빠졌음
Global DragRows169 := 2.5 ; v0.6: 16:9에서 한 번에 끌어 올릴 행 수(화면 약 4.7행 → 약 2행 겹침). v0.5의 반 칸 휠(Delta169)은 게임이 1칸으로 처리해 폐기
Global RowPitchXR := 0.077 ; 행 간격 / 창 폭 (실측: 4:3 1850폭 142px, 16:9 1280폭 98.5px — 두 비율 공통)
Global TopNotch := 15    ; 맨 위로 갈 때 한 번에 올릴 휠 칸 수
Global StableStep := 120  ; 멈춤 확인 표본 간격(ms). 두 표본이 같으면 멈춤 — 웹 캡처 조건(약 1초 멈춤)보다 훨씬 짧게
Global StableMax := 2000  ; 멈춤 확인 최대 대기
Global DoneWin  := 0      ; v0.12: 스캔 결과가 뜬 브라우저 창
Global DoneOld  := 0      ; v0.12: 시작할 때 이미 떠 있던 지난 결과 창(무시)
Global Dragging := false  ; v0.25: 목록을 끄느라 왼쪽 버튼을 누르고 있는지
OnExit("ReleaseDrag")
OnExit("WinBack")          ; v0.32: 어떻게 끝나든 키운 게임 창을 되돌림
Global BandHwnd := 0      ; v0.18: 안내 띠 창
Global BandTone := "arona" ; v0.19: 띠 색 테마(arona · plana)
Global BandCps  := 45     ; v0.23: 대사가 1초에 나오는 글자 수(웹 SAY_CPS와 같음)
Global BandCur  := {line: "", sub: "", face: "", n: 0, t0: 0, x: 0, y: 0, w: 0}   ; v0.23: 지금 띠의 내용. n = 나온 글자 수, t0 = 출력을 시작한 시각
Global BandArg  := ""     ; v0.35: 마지막 Band()가 받은 기본 문구(웹이 now를 바꾸면 다시 그릴 때 씀)
Global BandNow  := ""     ; v0.35: 띠에 마지막으로 반영한 now
Global WebRaw   := "", WebMsgs := {}   ; v0.35: 웹이 보낸 문구(제목 그대로 / 이름표별)
Global BandGen  := 0      ; v0.23: 띠를 새로 부를 때마다 1씩 늘어남(F10이 끼어들면 앞의 그리기를 그만둠)
Global BandMs   := 260    ; v0.19: 띠가 미끄러져 나타나는 시간(ms)
Global SameMax  := 3      ; 점 96개 중 이 이하만 바뀌면 "같은 화면"
Global MaxSteps := 80     ; 안전장치: 최대 휠 횟수
Global ListXR   := 2/3    ; 휠 위치(클라이언트 영역 비율) — 리스트 패널 위
Global DragXR   := 0.533  ; v0.10: 끌기 가로 위치 — 첫 열 왼쪽 여백(실측 0.528~0.538, 4:3·16:9 공통). 오른쪽 여백은 스크롤 막대가 잡히므로 쓰지 말 것(v0.9 0.963 실패)
Global ListYR   := 0.5
Global OutXR    := 0.25   ; 대기 중 커서 위치(왼쪽 아이템 그림 쪽, 리스트 밖)
Global OutYR    := 0.5
Global GameSel  := "ahk_exe BlueArchive.exe"
Global UseFilter := true  ; v0.4: 시작 때 인벤토리 필터를 "소모품 + 선물"로 걸기(선물 선택 상자는 소모품). 끝나도 되돌리지 않음(사용자 결정)

; v0.4: 필터 화면 좌표(클라이언트 영역 비율). 게임 비율은 4:3·16:9 두 가지뿐이고 UI는 창 크기에 비례.
;   실측(12-22 사용자 캡처): 4:3 = 1850×1388·1280×960, 16:9 = 2000×1125·1280×720. 가로 비율은 두 비율이 같고 세로만 다름.
Global F_X := {filter: 0.845, reset: 0.870, elph: 0.227, cons: 0.412, gift: 0.597, ok: 0.598}
Global F_Y43  := {filter: 0.118, reset: 0.295, row1: 0.423, row2: 0.491, ok: 0.746}
Global F_Y169 := {filter: 0.158, reset: 0.227, row1: 0.398, row2: 0.488, ok: 0.829}

; v0.28: 학생 목록 좌표. 목록은 위쪽 기준으로 붙어 있어 세로도 "창 폭"에 대한 비율(4:3·16:9 공통, 실측 1850×1388·1280×720). 필터 창의 버튼 자리는 아이템 필터와 같음(F_X·F_Y43·F_Y169)
Global L_All   := {x: 0.312, y: 0.0897}   ; All 탭의 글자 왼쪽 빈 곳
Global L_First := {x: 0.110, y: 0.260}    ; 왼쪽 맨 위 학생 카드. 카드 세로 = 평소 0.155~0.310, 검색 칸이 열려 있으면 0.202~0.355 → 둘 다 드는 자리(v0.31: 0.215 → 0.260)
Global L_FindX := {x: 0.6727, y: 0.1563}  ; v0.31: 검색 칸 오른쪽 X
Global BackMs  := 1000    ; v0.31: 상세 화면에서 목록으로 나온 뒤, 화면이 멈추고 나서 더 기다리는 시간(ms)

; v0.32: 학생 스캔 때의 게임 화면 폭(px)
Global FitW    := 1280    ; 키울 폭
Global FitFrom := 1200    ; 이보다 작을 때만 키움
Global FitMin  := 1000    ; 이보다 작으면 스캔하지 않음(student_detail.js의 MIN_W와 맞출 것)
Global WinOld  := ""      ; 키우기 전 창 {id, x, y, w, h}와 키운 뒤 크기(fw, fh). 비어 있으면 되돌릴 것이 없음

Global PanelMin := 0.07   ; v0.8: 리스트 자리에서 패널 바탕색이 차지하는 최소 비율(샘플 19장: 아이템 화면 0.13~0.16, 설정 창·학생 목록 0~0.024)

; v0.9: 게임이 더 높은 권한이면 여기서 관리자 권한으로 다시 실행(게임이 아직 안 켜져 있으면 F10으로 시작할 때 다시 확인)
If NeedAdmin()
    RunAsAdmin()

; v0.8: 실행하면 2초 뒤 바로 시작. 그 사이 F10을 누르면 Running이 꺼져 취소됨
Global Running := true    ; 계속해도 되는지(F10을 누르면 꺼짐)
Global Busy    := true    ; v0.20: 스캔이 실제로 도는 중인지. 중지를 눌러도 정리가 끝날 때까지는 켜져 있음
Global KeyHeld := false, KeyTick := 0   ; v0.20: F10 누르고 있음 / 마지막 입력 시각
Global StopTick := 0       ; v0.20: F10으로 멈춘 시각. 여러 번 눌러 멈췄을 때 남은 입력이 새 스캔을 시작하지 않게 0.8초 동안 무시
SetTimer, IdleCheck, 1000   ; v0.16
ArrangeWins()
Loop, 2 {
    Band(StudentMode ? Say("이제 시작할게요! 게임 창은 그대로 두세요.", "곧 시작합니다. 게임 창을 그대로 두어 주십시오.") : Say("이제 시작할게요! 마우스는 그대로 두세요.", "곧 시작합니다. 마우스를 움직이지 말아 주십시오."), 3 - A_Index "초 뒤 시작 · F10 취소 · Ctrl+F10 종료", 0, "start", "start", 3 - A_Index)
    end := A_TickCount + 1000
    While (Running && A_TickCount < end)   ; v0.20: 취소가 바로 되게
        Sleep, 30
    If (!Running)
        Break
}
If (Running) {
    Scan_Run()
    If (!Running)
        StopTick := A_TickCount
    Running := false
} Else
    Band(Say("취소했어요! 다시 하시려면 F10을 눌러 주세요.", "취소했습니다. 다시 하시려면 F10을 눌러 주십시오."), "F10 시작 · Ctrl+F10 종료", 3000, "", "cancel"), StopTick := A_TickCount
Busy := false
Return

$F10::
    ; 누르고 있으면 반복 입력이 들어옴 → 무시. 뗀 신호를 놓쳤어도 1.2초 뒤에는 다시 받음
    If (KeyHeld && A_TickCount - KeyTick < 1200) {
        KeyTick := A_TickCount
        Return
    }
    KeyHeld := true, KeyTick := A_TickCount
    If (Busy) {
        If (Running) {
            Running := false      ; 진행 중인 루프가 멈춤
            Band(Say("잠시만요, 멈추고 있어요!", "중단하는 중입니다. 잠시 기다려 주십시오."), "중지하는 중", 0, "process1", "stopping")
        }
        Return
    }
    If (A_TickCount - StopTick < 800)
        Return
    Busy := true, Running := true
    SetTimer, ScanStart, -10      ; v0.20: 여기서 바로 돌리면 F10 입력 자리를 차지해 다음 F10이 무시될 수 있음
Return

$F10 Up::KeyHeld := false

ScanStart:
    ArrangeWins()
    Scan_Run()
    If (!Running)
        StopTick := A_TickCount
    Running := false, Busy := false
Return

^F10::
    If (Busy)          ; v0.26
        ToScanner()
    ExitApp
Return

MouseBlocked:      ; v0.24: 잠근 동안 사용자가 누른 마우스 버튼·휠을 버림(LockMouse)
Return

; v0.16: 멈춰 있는 동안(F10 중지·필터 확인 실패 등) 스캐너 창이 닫히면 종료
IdleCheck:
    If (!Busy && !ScannerWin())
        ExitApp
Return

Scan_Run() {
    If !WinExist(GameSel) {
        Band(Say("어라? 게임 창이 안 보여요. 게임을 켜 주세요!", "게임 창이 확인되지 않습니다. 게임을 켜 주십시오."), "게임을 켠 뒤 F10", 3000, "", "nogame")
        Return
    }
    If NeedAdmin()        ; v0.9: 실행한 뒤에 게임을 관리자 권한으로 켠 경우
        RunAsAdmin()
    WinActivate, %GameSel%
    WinWaitActive, %GameSel%, , 2
    If ErrorLevel {
        Band(Say("게임 창을 못 띄웠어요. 게임 화면을 한 번 눌러 주세요!", "게임 창을 띄우지 못했습니다. 게임 화면을 눌러 주십시오."), "게임 화면을 누른 뒤 F10", 3000, "", "noshow")
        Return
    }
    If (StudentMode)      ; v0.27
        Return Student_Run()
    hwnd := WinExist(GameSel)
    DoneWin := 0, DoneOld := 0
    DoneOld := FindDone()
    If WinExist("스캔 확인 필요 · BlueArchive") {   ; v0.26: 스캐너가 이미 중단·확인 화면이면 새로 읽어도 받지 않음
        ToScanner()
        Band(Say("스캐너 창에서 「다시 스캔」을 눌러 주세요!", "스캐너 창에서 「다시 스캔」을 눌러 주십시오."), "보조 프로그램을 종료합니다", 0, "process1", "rescan")
        Sleep, 3000
        ExitApp
    }

    ; v0.8: 아이템 화면인지 확인(창이 막 앞으로 나온 직후일 수 있어 최대 3초 기다림)
    Loop, 15 {
        onList := IsItemList(hwnd)
        If (onList || !Wait(200, hwnd))
            Break
    }
    If (!Running)            ; v0.20: 필터 버튼을 누르기 전에 중지 확인
        Return Stopped()
    If (!onList) {
        Band(Say("어라? 아이템 화면이 안 보여요. 아이템 인벤토리를 열어 주세요!", "아이템 화면이 확인되지 않습니다. 아이템 인벤토리를 열어 주십시오."), "아이템 인벤토리를 연 뒤 F10", 6000, "", "noitem")
        Return
    }

    ; 0) 필터: 비율 인식 → 필터 버튼 → 전체 초기화 → 소모품 → 선물 → 확인 (색으로 확인, 어긋나면 중단)
    If (UseFilter) {
        If !ApplyFilter(hwnd) {
            If (!Running)          ; v0.20: F10으로 멈춘 것을 필터 실패로 안내하지 않게
                Stopped(true)
            Else If (DoneWin || !WinActive("ahk_id " hwnd))
                Stopped()
            Return
        }
    }

    ; 1) 맨 위로: 휠을 한꺼번에 굴리고, 멈출 때까지 기다렸다가 비교. 안 바뀌면 맨 위
    ;    v0.2: 휠 사이에 0.6초씩 쉬면 웹이 그 화면을 "멈춤"으로 보고 캡처함 → 멈춤 확인만 짧게(0.25초 남짓)
    ;          맨 위에서 휠을 올리면 탄성 스크롤로 살짝 튕김 → 고정 대기 후 비교하면 "바뀜"으로 보여 계속 올렸음
    ;    v0.36: 필터를 맞췄으면 이미 맨 위이므로 건너뜀
    If (!UseFilter || GameRatio(hwnd) = "") {
        Band(Say("목록을 맨 위로 올리고 있어요!", "목록을 맨 위로 이동하는 중입니다."), BandHold(), 0, "", "top")
        Loop, 30 {
            before := PanelSig(hwnd)
            Wheel(hwnd, "WheelUp", TopNotch, 10)
            If !WaitStable(hwnd, after)
                Return Stopped()
            d := SigDiff(before, after)
            If (d <= SameMax)
                Break
        }
    }

    ; 2) 첫 화면 캡처 대기
    MoveOut(hwnd)
    Band(BandScan(), "1번째 화면 · F10 중지", 0, "", "scan", 1)
    If !WaitCapture(hwnd)
        Return Stopped()

    ; 3) 휠 → 멈춤 확인 → 대기 반복, 리스트가 안 바뀌면 끝
    ; v0.5: 휠 1칸(120) = 정확히 4행(두 비율 공통). 화면에 4:3은 약 7행, 16:9는 약 4.7행만 보임
    ;       → 16:9는 겹침이 잘린 줄뿐이라 묶음이 나뉨(실사용 12-22) → 16:9는 반 칸(60 = 약 2행)
    ; v0.6: 반 칸(60)도 게임은 1칸과 똑같이 4행 내림(휠 1회 = 4행, 양 무관 — 실사용 12-23, 7장 3묶음)
    ;       → 16:9는 리스트를 마우스로 끌어 DragRows169행만큼 올림. 4:3은 휠 1칸 그대로(검증됨)
    useDrag := (GameRatio(hwnd) = "16:9"), dragX := DragXR
    Loop, %MaxSteps% {
        before := PanelSig(hwnd)
        If (useDrag)
            DragUp(hwnd, DragRows169, dragX)
        Else
            WheelBy(hwnd, -120 * Notch)
        MoveOut(hwnd)
        If !WaitStable(hwnd, after)
            Return Stopped()
        d := SigDiff(before, after)
        If (d <= SameMax && A_Index = 1 && useDrag) {
            ; v0.9: 여백 끌기가 먹지 않은 경우 → 예전 위치(아이템 위)에서 다시. 되면 이후로도 그 위치를 씀
            dragX := ListXR
            DragUp(hwnd, DragRows169, dragX)
            MoveOut(hwnd)
            If !WaitStable(hwnd, after)
                Return Stopped()
            d := SigDiff(before, after)
        }
        If (d <= SameMax && A_Index = 1 && useDrag) {
            ; 끌기가 먹지 않은 경우 → 휠로 바꿔 다시(16:9에서 묶음이 나뉠 수 있음)
            useDrag := false
            Band(BandScan(), "휠로 바꿔 진행 · F10 중지", 0, "", "scan_wheel")
            WheelBy(hwnd, -120 * Notch)
            MoveOut(hwnd)
            If !WaitStable(hwnd, after)
                Return Stopped()
            d := SigDiff(before, after)
        }
        If (d <= SameMax) {
            ; v0.7: 다 끝나면 스스로 종료(배포용 exe는 한 번 쓰고 끝 — 사용자 요청 12-23). 중간에 멈춘 경우는 남겨 둠(F10으로 다시)
            ;       마지막 화면은 직전 단계 대기 중에 이미 캡처됐으므로 바로 꺼도 됨. 툴팁을 읽을 시간만 둠
            Finish()
        }
        Band(BandScan(), A_Index + 1 "번째 화면 · F10 중지", 0, "", "scan", A_Index + 1)   ; 대사가 같으면 작은 글씨만 바뀜
        If !WaitCapture(hwnd)
            Return Stopped()
    }
    Band(Say("목록이 너무 길어서 여기까지만 읽었어요.", "목록이 너무 길어 중단했습니다."), "최대 " MaxSteps "번까지만 내립니다", 4000, "", "toolong", MaxSteps)
}

; v0.16: 스캐너 창(최소화 포함). 제목은 스캐너 index.html의 <title>과 wizShow가 정함 — 바꾸면 함께 고칠 것
; v0.27: 학생 스캔이면 학생 스캐너 창(student.html의 <title>). gift = 항상 선물 스캐너 창
ScannerWin(gift := false) {
    If (StudentMode && !gift)
        Return WinExist("BlueArchive 학생 스캐너") + 0
    id := WinExist("BlueArchive 인벤토리 스캐너")
    Return (id ? id : WinExist("스캔 확인 필요 · BlueArchive")) + 0   ; 없으면 "0x0" 글자 대신 숫자 0
}

; v0.15: 뒤에 둘 창부터 차례로 활성화(최소화돼 있으면 원래 크기로 되살아남). 브라우저 창만 제목으로 찾고, 없으면(다른 탭이 앞에 있음 등) 건너뜀
ArrangeWins() {
    If !WinExist(GameSel)
        Return
    For i, sel in ["Blue Archive 선물 플래너 ahk_class Chrome_WidgetWin_1", (StudentMode ? "BlueArchive 학생 스캐너" : "BlueArchive 인벤토리 스캐너") " ahk_class Chrome_WidgetWin_1", GameSel] {
        id := WinExist(sel)
        If (!id)
            Continue
        WinActivate, ahk_id %id%
        WinWaitActive, ahk_id %id%, , 0.5
    }
}

; v0.9: 관리자 권한으로 다시 실행해야 하는지. 게임이 이 스크립트보다 높은 권한이면 입력이 막힘(UIPI). 권한을 못 읽으면 필요한 것으로 봄
NeedAdmin() {
    If (A_IsAdmin)
        Return false
    WinGet, gpid, PID, %GameSel%
    If (!gpid)
        Return false
    hProc := DllCall("OpenProcess", "UInt", 0x1000, "Int", 0, "UInt", gpid, "Ptr")   ; PROCESS_QUERY_LIMITED_INFORMATION
    If (!hProc)
        Return true
    game := ProcLevel(hProc)
    DllCall("CloseHandle", "Ptr", hProc)
    own := ProcLevel(DllCall("GetCurrentProcess", "Ptr"))
    Return (game = "" || own = "" || game > own)
}

; 프로세스의 권한 등급(무결성 수준: 일반 0x2000, 관리자 0x3000). 못 읽으면 ""
ProcLevel(hProc) {
    hTok := 0, len := 0
    If !DllCall("advapi32\OpenProcessToken", "Ptr", hProc, "UInt", 0x8, "Ptr*", hTok)
        Return ""
    VarSetCapacity(buf, 256, 0)
    ok := DllCall("advapi32\GetTokenInformation", "Ptr", hTok, "Int", 25, "Ptr", &buf, "UInt", 256, "UInt*", len)   ; TokenIntegrityLevel
    DllCall("CloseHandle", "Ptr", hTok)
    If (!ok)
        Return ""
    sid := NumGet(buf, 0, "Ptr")
    cnt := DllCall("advapi32\GetSidSubAuthorityCount", "Ptr", sid, "Ptr")
    sub := DllCall("advapi32\GetSidSubAuthority", "Ptr", sid, "UInt", NumGet(cnt + 0, 0, "UChar") - 1, "Ptr")
    Return NumGet(sub + 0, 0, "UInt")
}

RunAsAdmin() {
    arg := StudentMode ? "student" : "start"      ; v0.27: 다시 실행돼도 같은 쪽을 스캔
    ; v0.7: exe로 컴파일하면 A_AhkPath는 AHK 설치 경로(없으면 빈 값)라 exe 자신을 다시 실행
    If (A_IsCompiled)
        Run, *RunAs "%A_ScriptFullPath%" %arg%, , UseErrorLevel
    Else
        Run, *RunAs "%A_AhkPath%" "%A_ScriptFullPath%" %arg%, , UseErrorLevel
    ExitApp
}

; 클라이언트 영역(화면 좌표)
GetClient(hwnd, ByRef x, ByRef y, ByRef w, ByRef h) {
    VarSetCapacity(rc, 16, 0)
    DllCall("GetClientRect", "Ptr", hwnd, "Ptr", &rc)
    w := NumGet(rc, 8, "Int"), h := NumGet(rc, 12, "Int")
    VarSetCapacity(pt, 8, 0)
    DllCall("ClientToScreen", "Ptr", hwnd, "Ptr", &pt)
    x := NumGet(pt, 0, "Int"), y := NumGet(pt, 4, "Int")
}

; v0.5: 휠을 임의 단위로(120 = 1칸, 음수 = 아래). Send {WheelDown}은 항상 120이라 mouse_event로 직접 보냄
WheelBy(hwnd, amount) {
    GetClient(hwnd, x, y, w, h)
    LockMouse(true, false)      ; v0.24: mouse_event로 보낸 휠은 사용자 휠과 구분되지 않아 휠은 막지 않음
    MouseMove, % x + Round(w * ListXR), % y + Round(h * ListYR)
    Sleep, 60
    DllCall("mouse_event", "UInt", 0x0800, "UInt", 0, "UInt", 0, "Int", amount, "UPtr", 0)   ; MOUSEEVENTF_WHEEL
    Sleep, 100
    LockMouse(false)
}

; v0.6: 리스트를 rows행만큼 위로 끌어 올림(= 아래 내용이 올라옴). 끈 뒤 잠깐 멈췄다 놓아 관성을 없앰.
;   시작점은 리스트 아래쪽(세로 0.78), 끝점도 리스트 안에 들도록. 끌기가 기준 거리를 넘으면 게임은 클릭으로 보지 않음.
DragUp(hwnd, rows, xr) {
    GetClient(hwnd, x, y, w, h)
    sx := x + Round(w * xr), sy := y + Round(h * 0.78), dist := Round(w * RowPitchXR * rows)
    LockMouse(true)             ; v0.24: 끄는 도중 마우스를 건드리면 끈 거리가 달라져 앞뒤 화면이 안 이어짐
    MouseMove, %sx%, %sy%
    Sleep, 80
    Dragging := true
    Click, Down
    Sleep, 80
    Loop, 15 {
        If (!Running)       ; v0.20: 중지하면 바로 놓음
            Break
        MouseMove, %sx%, % sy - Round(dist * A_Index / 15)
        Sleep, 25
    }
    end := A_TickCount + 400
    While (Running && A_TickCount < end)   ; 멈춘 채로 잠깐 → 놓을 때 속도 0(관성 없음)
        Sleep, 25
    Click, Up
    Dragging := false
    Sleep, 100
    LockMouse(false)
}

; v0.25: 어떤 이유로 종료되든 누르고 있던 버튼을 뗌
ReleaseDrag() {
    If (Dragging)
        Click, Up
}

Wheel(hwnd, dir, n, gap) {
    GetClient(hwnd, x, y, w, h)
    LockMouse(true)
    MouseMove, % x + Round(w * ListXR), % y + Round(h * ListYR)
    Sleep, 60
    Loop, %n% {
        If (!Running)
            Break
        Send, {%dir%}
        Sleep, %gap%
    }
    Sleep, 60
    LockMouse(false)
}

; v0.8: 리스트 패널 자리(가로 0.54~0.96, 세로 0.22~0.84)를 40×40점으로 훑어 패널 바탕색(195,209,211) 비율로 아이템 화면인지 판단
IsItemList(hwnd) {
    GetClient(hwnd, x, y, w, h)
    If (w <= 0 || h <= 0)
        Return false
    s := Snap(x, y, w, h), n := 0
    Loop, 40 {
        py := Round(h * (0.22 + 0.62 * (A_Index - 1) / 39))
        Loop, 40 {
            c := DllCall("GetPixel", "Ptr", s.dc, "Int", Round(w * (0.54 + 0.42 * (A_Index - 1) / 39)), "Int", py, "UInt")   ; 0x00BBGGRR
            If (Abs((c & 0xFF) - 195) <= 10 && Abs((c >> 8 & 0xFF) - 209) <= 10 && Abs((c >> 16 & 0xFF) - 211) <= 10)
                n++
        }
    }
    SnapFree(s)
    Return (n / 1600 >= PanelMin)
}

; ── v0.4: 필터 자동 설정 ──
; 게임 비율: 클라이언트 가로/세로로 판단(4:3 = 1.33, 16:9 = 1.78). 그 밖이면 ""
GameRatio(hwnd) {
    GetClient(hwnd, x, y, w, h)
    If (h <= 0)
        Return ""
    r := w / h
    Return (r > 1.25 && r < 1.45) ? "4:3" : (r > 1.65 && r < 1.90) ? "16:9" : ""
}

ClickAt(hwnd, rx, ry) {
    GetClient(hwnd, x, y, w, h)
    MouseMove, % x + Round(w * rx), % y + Round(h * ry)
    Sleep, 80
    Click
    Sleep, 80
}

; (rx, ry) 둘레 사각형(반폭 = 창 폭 × rr) 안에 선명한 하늘색(체크 표시·확인 버튼) 점이 있는지
;   켜진 체크 ≈ (40,190,235), 확인 버튼 ≈ (90,210,250) / 필터 없을 때 회색 체크 ≈ (200,215,225)는 해당 안 됨
HasCyan(hwnd, rx, ry, rr := 0.012, minFrac := 0) {
    GetClient(hwnd, x, y, w, h)
    s := Snap(x, y, w, h)
    cx := Round(w * rx), cy := Round(h * ry), d := Round(w * rr), n := 0, tot := 0
    yy := cy - d
    While (yy <= cy + d) {
        xx := cx - d
        While (xx <= cx + d) {
            c := DllCall("GetPixel", "Ptr", s.dc, "Int", xx, "Int", yy, "UInt")   ; 0x00BBGGRR
            r := c & 0xFF, g := (c >> 8) & 0xFF, b := (c >> 16) & 0xFF
            tot++
            If (b >= 200 && g >= 150 && r <= 140 && b - r >= 90)
                n++
            xx += 2
        }
        yy += 2
    }
    SnapFree(s)
    Return minFrac ? (n >= tot * minFrac) : (n >= 3)   ; 버튼은 면적 비율, 체크 표시는 점 3개 이상
}

; 표시 설정 창의 확인 버튼이 보이는지(want=true) / 사라졌는지(false) 최대 ms 기다림(F10 중지·창 이탈 시 false)
;   버튼 가운데는 "확인" 글자(진한색)라 글자 왼쪽 빈 면(가로 0.535)이 60% 이상 하늘색인지로 판단 —
;   점 몇 개로만 보면 창이 닫힌 뒤 그 자리의 하늘색 아이템 아이콘을 버튼으로 오인할 수 있음
WaitOkBtn(hwnd, ry, want, ms) {
    end := A_TickCount + ms
    Loop {
        If (HasCyan(hwnd, 0.535, ry, 0.012, 0.6) = want)
            Return true
        If (A_TickCount > end || !Wait(100, hwnd))
            Return false
    }
}

ApplyFilter(hwnd) {
    ratio := GameRatio(hwnd)
    If (ratio = "") {
        Band(Say("이 화면 비율에서는 필터를 못 맞춰요. 그대로 읽을게요!", "이 화면 비율은 필터를 설정할 수 없습니다. 그대로 진행합니다."), "4:3·16:9 화면에서만 자동 설정", 0, "process1", "ratio")
        Return Wait(1500, hwnd)
    }
    Y := (ratio = "4:3") ? F_Y43 : F_Y169
    Band(Say("필터를 「소모품 + 선물」로 맞추고 있어요!", "필터를 「소모품 + 선물」로 설정하는 중입니다."), "마우스 잠금 중 · F10 중지", 0, "", "filter")
    LockMouse(true)
    ok := FilterSteps(hwnd, Y)
    LockMouse(false)
    Return ok && Wait(800, hwnd)                              ; 목록 다시 그리기(Now Loading) 대기
}

; v0.24: 사용자의 마우스 입력 막기/풀기. 이동은 BlockInput(관리자 권한 필요 없음), 버튼·휠은 아무것도 안 하는 핫키(체크가 다시 풀리거나 다른 곳이 눌리지 않게)
;   이 스크립트가 보낸 클릭·이동에는 걸리지 않음. 핫키는 잠근 동안에만 등록해서 평소 클릭에는 영향 없음
LockMouse(on, wheel := true) {
    BlockInput, % on ? "MouseMove" : "MouseMoveOff"
    For i, k in ["LButton", "RButton", "MButton", "WheelUp", "WheelDown"]
        Hotkey, *%k%, MouseBlocked, % (on && (wheel || i <= 3)) ? "On" : "Off"
}

; 필터 버튼 → 전체 초기화 → 소모품 → 선물 → 확인. 단계마다 두 번까지 시도(v0.24)
FilterSteps(hwnd, Y) {
    Loop, 2 {
        ClickAt(hwnd, F_X.filter, Y.filter)
        If (opened := WaitOkBtn(hwnd, Y.ok, true, 3000))   ; 표시 설정 창의 확인 버튼(하늘색)이 뜰 때까지
            Break
        If (!Wait(50, hwnd) || !IsItemList(hwnd))           ; 중지했거나, 아이템 화면이 아니면 다시 누르지 않음
            Break
    }
    If (!opened) {
        Band(Say("설정 창이 안 열렸어요. 아이템 화면이 맞는지 봐 주세요!", "설정 창이 열리지 않았습니다. 아이템 화면인지 확인해 주십시오."), "아이템 화면을 확인한 뒤 F10", 6000, "", "filter_noopen")
        Return false
    }
    If !Wait(300, hwnd)
        Return false
    Loop, 2 {                                              ; 전체 초기화부터 하므로 다시 해도 결과가 같음
        ClickAt(hwnd, F_X.reset, Y.reset)
        If !Wait(300, hwnd)
            Return false
        ClickAt(hwnd, F_X.cons, Y.row2)
        If !Wait(250, hwnd)
            Return false
        ClickAt(hwnd, F_X.gift, Y.row2)
        If !Wait(300, hwnd)
            Return false
        MoveOut(hwnd)
        If !Wait(150, hwnd)
            Return false
        ok := HasCyan(hwnd, F_X.cons, Y.row2) && HasCyan(hwnd, F_X.gift, Y.row2) && !HasCyan(hwnd, F_X.elph, Y.row1)
        If (ok)
            Break
    }
    If (!ok) {
        Band(Say("어라? 필터가 생각과 달라요. 설정 창을 닫아 주세요!", "필터 체크가 예상과 다릅니다. 설정 창을 닫아 주십시오."), "표시 설정 창을 닫은 뒤 F10", 6000, "", "filter_bad")
        Return false
    }
    Loop, 2 {
        ClickAt(hwnd, F_X.ok, Y.ok)
        If WaitOkBtn(hwnd, Y.ok, false, 2000)              ; 창이 닫힐 때까지. 아직 떠 있으면 확인을 한 번 더
            Return true
        If !Wait(50, hwnd)
            Return false
    }
    Band(Say("설정 창이 안 닫혔어요. 직접 닫아 주시겠어요?", "설정 창이 닫히지 않았습니다. 직접 닫아 주십시오."), "표시 설정 창을 닫은 뒤 F10", 6000, "", "filter_noclose")
    Return false
}

; 클라이언트 영역을 메모리 DC로 한 번 복사(GetPixel로 빠르게 읽기). 다 쓰면 SnapFree
Snap(x, y, w, h) {
    hdcS := DllCall("GetDC", "Ptr", 0, "Ptr")
    dc   := DllCall("CreateCompatibleDC", "Ptr", hdcS, "Ptr")
    hbm  := DllCall("CreateCompatibleBitmap", "Ptr", hdcS, "Int", w, "Int", h, "Ptr")
    obm  := DllCall("SelectObject", "Ptr", dc, "Ptr", hbm, "Ptr")
    DllCall("BitBlt", "Ptr", dc, "Int", 0, "Int", 0, "Int", w, "Int", h, "Ptr", hdcS, "Int", x, "Int", y, "UInt", 0x00CC0020)
    DllCall("ReleaseDC", "Ptr", 0, "Ptr", hdcS)
    Return {dc: dc, hbm: hbm, obm: obm}
}
SnapFree(s) {
    DllCall("SelectObject", "Ptr", s.dc, "Ptr", s.obm)
    DllCall("DeleteObject", "Ptr", s.hbm)
    DllCall("DeleteDC", "Ptr", s.dc)
}

MoveOut(hwnd) {
    GetClient(hwnd, x, y, w, h)
    MouseMove, % x + Round(w * OutXR), % y + Round(h * OutYR)
}

; 리스트 패널 안쪽 8×12 점의 색 → 스크롤로 바뀌었는지 판단용
; v0.2: PixelGetColor 48번은 0.5초 넘게 걸려 읽는 도중에도 화면이 움직임 → 화면을 한 번 복사(BitBlt)해서 읽음
PanelSig(hwnd) {
    GetClient(hwnd, x, y, w, h)
    hdcS := DllCall("GetDC", "Ptr", 0, "Ptr")
    hdcM := DllCall("CreateCompatibleDC", "Ptr", hdcS, "Ptr")
    hbm  := DllCall("CreateCompatibleBitmap", "Ptr", hdcS, "Int", w, "Int", h, "Ptr")
    obm  := DllCall("SelectObject", "Ptr", hdcM, "Ptr", hbm, "Ptr")
    DllCall("BitBlt", "Ptr", hdcM, "Int", 0, "Int", 0, "Int", w, "Int", h, "Ptr", hdcS, "Int", x, "Int", y, "UInt", 0x00CC0020)
    sig := []
    Loop, 12 {
        py := Round(h * (0.22 + 0.62 * (A_Index - 1) / 11))
        Loop, 8 {
            px := Round(w * (0.58 + 0.34 * (A_Index - 1) / 7))
            sig.Push(DllCall("GetPixel", "Ptr", hdcM, "Int", px, "Int", py, "UInt"))   ; 0x00BBGGRR
        }
    }
    DllCall("SelectObject", "Ptr", hdcM, "Ptr", obm)
    DllCall("DeleteObject", "Ptr", hbm)
    DllCall("DeleteDC", "Ptr", hdcM)
    DllCall("ReleaseDC", "Ptr", 0, "Ptr", hdcS)
    Return sig
}

; 색이 크게(채널 차 > 24) 바뀐 점 개수
SigDiff(a, b) {
    diff := 0
    Loop, % a.Length() {
        ca := a[A_Index], cb := b[A_Index]
        If (Abs((ca >> 16 & 0xFF) - (cb >> 16 & 0xFF)) > 24
         || Abs((ca >> 8 & 0xFF) - (cb >> 8 & 0xFF)) > 24
         || Abs((ca & 0xFF) - (cb & 0xFF)) > 24)
            diff++
    }
    Return diff
}

; 화면이 멈출 때까지(연속 두 표본이 같을 때까지, 최대 StableMax) 기다림. 멈춘 화면의 점 색을 sig로 돌려줌
WaitStable(hwnd, ByRef sig) {
    prev := PanelSig(hwnd), start := A_TickCount
    Loop {
        If !Wait(StableStep, hwnd)
            Return false
        sig := PanelSig(hwnd)
        If (SigDiff(prev, sig) <= SameMax || A_TickCount - start > StableMax)
            Return true
        prev := sig
    }
}

; v0.11: 웹이 캡처할 시간. 리스트가 WaitMs 동안 안 바뀌면 끝, 바뀌면(늦게 뜬 칸) 그때부터 다시. 계속 바뀌어도 WaitMs + 6초까지만
WaitCapture(hwnd) {
    prev := PanelSig(hwnd), start := last := A_TickCount
    Loop {
        If !Wait(StableStep, hwnd)
            Return false
        cur := PanelSig(hwnd)
        If (SigDiff(prev, cur) > SameMax)
            prev := cur, last := A_TickCount
        If (A_TickCount - last >= WaitMs || A_TickCount - start >= WaitMs + 6000)
            Return true
    }
}

; 50ms씩 나눠 기다리며 F10 중지·게임 창 이탈을 확인. 계속해도 되면 true
Wait(ms, hwnd) {
    end := A_TickCount + ms
    While (A_TickCount < end) {
        If (DoneWin := FindDone())   ; v0.12: 웹이 끝났다고 알림 → Stopped()에서 마무리
            Return false
        If !ScannerWin()             ; v0.16: 스캔 중에 스캐너 창을 닫음 = 취소
            ExitApp
        If (!Running || !WinActive("ahk_id " hwnd))
            Return false
        BandLive()               ; v0.35
        Sleep, 50
    }
    Return true
}

; v0.12: 결과가 뜬 창 찾기. 제목은 웹이 정함(플래너 scanApply, 스캐너 wizShow) — 글자를 바꾸면 함께 바꿀 것
FindDone() {
    WinGet, id, ID, 스캔 완료 · Blue Archive
    If (!id)
        WinGet, id, ID, 스캔 확인 필요 · BlueArchive
    If (!id)
        DoneOld := 0
    Return (id && id != DoneOld) ? id : 0
}

; v0.12: 끝. 결과 창이 아직이면 최대 9초 기다렸다가(웹의 예비 판정 7초) 앞으로 가져오고 종료. 그 사이 사용자가 다른 창으로 갔으면 건드리지 않음
Finish() {
    Band(Say("끝까지 다 읽었어요! 결과를 기다리고 있어요.", "목록을 끝까지 읽었습니다. 결과를 기다리는 중입니다."), "잠시만 기다려 주세요", 0, "", "wait")
    end := A_TickCount + 9000
    While (Running && !DoneWin && A_TickCount < end && WinActive(GameSel)) {
        Sleep, 50
        DoneWin := FindDone()
    }
    Band(Say("스캔 완료! 수고하셨어요, 선생님!", "스캔 완료. 수고하셨습니다, 선생님."), DoneWin ? "결과 창으로 돌아갑니다" : "브라우저에서 결과를 확인해 주세요", 0, "comp", "done")   ; v0.18: 결과 창이 앞으로 나오기 전에 먼저 표시
    If (DoneWin && WinActive(GameSel))
        WinActivate, ahk_id %DoneWin%
    Sleep, % DoneWin ? 1000 : 2500
    ExitApp
}

; v0.26: 멈추면 항상 종료. F10으로 멈췄으면 스캐너 창을 앞으로(웹이 그걸 보고 중단으로 처리), 다른 창으로 간 것이면 그 창을 가리지 않음
Stopped(inFilter := false) {
    If (DoneWin)
        Finish()
    left := Running
    If (!left)
        ToScanner()
    If (left)
        Band(Say("게임 창을 벗어나서 멈췄어요!", "게임 창을 벗어나 중단했습니다."), "다시 하려면 스캐너 창에서 「다시 스캔」", 0, "process1", "left")
    Else If (inFilter)
        Band(Say("멈췄어요! 설정 창이 열려 있으면 닫아 주세요.", "중단했습니다. 설정 창이 열려 있으면 닫아 주십시오."), "다시 하려면 스캐너 창에서 「다시 스캔」", 0, "process1", "stop_filter")
    Else
        Band(Say("멈췄어요! 스캐너 창을 확인해 주세요.", "중단했습니다. 스캐너 창을 확인해 주십시오."), "다시 하려면 스캐너 창에서 「다시 스캔」", 0, "process1", "stop")
    Sleep, 3500
    ExitApp
}

; v0.26: 스캐너 창을 앞으로. 끄는 중이었으면 버튼부터 뗌
ToScanner() {
    ReleaseDrag()
    Dragging := false
    If (id := ScannerWin())
        WinActivate, ahk_id %id%
}

; ── v0.27: 학생 스캔(학생 상세 화면을 → 키로 넘기기) ──
; 스캐너(student.html)가 한 명을 읽을 때마다 창 제목의 [순번]을 올림 → 오르면 바로 다음 학생으로. "[순번 끝]" = 한 바퀴
;   게임의 상세 화면은 좌우 방향키로 넘어감(사용자 확인 12-27). 시험용 dev\student_next.ahk로 257명을 206초에 한 바퀴(다시 누름 0번)
Student_Run() {
    hwnd := WinExist(GameSel), seq := StudentSeq(over)
    If (seq < 0) {
        Band(Say("스캐너 창에서 「게임 창 선택」을 먼저 눌러 주세요!", "스캐너 창에서 「게임 창 선택」을 먼저 눌러 주십시오."), "게임 창을 공유한 뒤 F10", 6000, "", "stu_noshare")
        Return
    }
    If !Student_Open(hwnd, seq, over)          ; v0.28: 목록에서 첫 학생까지
        Return
    Band(StudentLine(), "F10 중지", 0, "", "stu_scan")
    n := 0, miss := 0, drawn := 0
    Loop, 900 {                  ; 안전장치: 두 바퀴 넘게는 돌지 않음
        If (over)
            StudentFinish(n)
        If (!Running || !WinActive("ahk_id " hwnd))
            Return StudentStop()
        SendEvent, {Right down}
        Sleep, 50
        SendEvent, {Right up}
        If (drawn != n + 1)      ; v0.33: 다시 누를 때는 숫자가 같으므로 그리지 않음
            drawn := n + 1, Band(StudentLine(), drawn "명 확인 · F10 중지", 0, "", "stu_scan", drawn)      ; 대사가 같으면 작은 글씨만 바뀜
        If StudentWait(hwnd, seq, over, 2000) {
            n++, miss := 0
            Continue
        }
        If (++miss >= 4) {       ; 네 번 눌러도 안 읽힘: 상세 화면이 아니거나 다른 창이 떠 있음
            If (!Running || !WinActive("ahk_id " hwnd))
                Return StudentStop()
            Band(Say("어라? 다음 학생이 안 읽혀요. 게임 화면을 확인해 주세요!", "다음 학생이 판독되지 않습니다. 게임 화면을 확인해 주십시오."), "학생 상세 화면을 연 뒤 F10", 6000, "", "stu_noread")
            Return
        }
    }
    StudentStop()
}

; v0.32: 게임 화면이 작으면 키움. 처음 크기·위치는 WinOld에 기억. true = 읽을 수 있는 크기
WinFit(hwnd) {
    GetClient(hwnd, x, y, cw, ch)
    WinGet, mm, MinMax, ahk_id %hwnd%
    If (cw >= FitFrom || mm = 1 || cw <= 0 || ch <= 0)
        Return cw >= FitMin
    Band(Say("게임 창을 읽기 좋은 크기로 맞출게요! 끝나면 되돌려 놓을게요.", "게임 창을 판독에 맞는 크기로 조정합니다. 완료 후 원래대로 되돌립니다."), "F10 중지", 0, "", "stu_size")
    WinGetPos, ox, oy, ow, oh, ahk_id %hwnd%
    ; 게임이 있는 모니터의 작업 영역(작업 표시줄 제외)
    VarSetCapacity(mi, 40, 0), NumPut(40, mi, 0, "UInt")
    mon := DllCall("MonitorFromWindow", "Ptr", hwnd, "UInt", 2, "Ptr")
    If !DllCall("GetMonitorInfo", "Ptr", mon, "Ptr", &mi)
        Return cw >= FitMin
    L := NumGet(mi, 20, "Int"), T := NumGet(mi, 24, "Int"), R := NumGet(mi, 28, "Int"), B := NumGet(mi, 32, "Int")
    fx := ow - cw, fy := oh - ch         ; 테두리·제목 표시줄
    ratio := GameRatio(hwnd), k := (ratio = "4:3") ? 3 / 4 : (ratio = "16:9") ? 9 / 16 : ch / cw
    nw := Min(FitW, R - L - fx, Floor((B - T - fy) / k)), nh := Round(nw * k)
    If (nw <= cw)                        ; 모니터가 좁아 더 키울 수 없음
        Return cw >= FitMin
    nx := Max(L, Min(ox, R - nw - fx)), ny := Max(T, Min(oy, B - nh - fy))
    If (!WinOld || WinOld.id != hwnd)    ; 멈췄다가 F10으로 다시 시작해도 맨 처음 것을 지킴
        WinOld := {id: hwnd, x: ox, y: oy, w: ow, h: oh}
    Loop, 2 {
        DllCall("SetWindowPos", "Ptr", hwnd, "Ptr", 0, "Int", nx, "Int", ny, "Int", nw + fx, "Int", nh + fy, "UInt", 0x14)   ; 순서·포커스는 그대로
        go := Wait(700, hwnd)            ; 게임이 화면을 다시 그리고, 스캐너가 새 크기로 읽을 때까지
        WinGetPos, , , fw, fh, ahk_id %hwnd%
        WinOld.fw := fw, WinOld.fh := fh
        GetClient(hwnd, x, y, cw, ch)
        If (!go || Abs(cw - nw) <= 2)
            Break
    }
    If (!go)
        Return false
    WaitStable(hwnd, sig)
    Band(Say("크기를 맞췄어요! 이제 화면을 확인할게요.", "크기 조정 완료. 화면을 확인합니다."), "F10 중지", 0, "", "stu_sized")
    Return cw >= FitMin
}

; v0.32: 키웠던 게임 창을 처음 크기·위치로. 그사이 사용자가 크기를 바꿨으면 그대로 둠(끝낼 때마다 불리므로 값을 돌려주지 말 것 — OnExit에서 0이 아니면 종료가 취소됨)
WinBack() {
    If !IsObject(WinOld)
        Return
    o := WinOld, WinOld := "", id := o.id
    If !WinExist("ahk_id " id)
        Return
    WinGet, mm, MinMax, ahk_id %id%
    WinGetPos, , , w, h, ahk_id %id%
    If (mm != 0 || Abs(w - o.fw) > 2 || Abs(h - o.fh) > 2)
        Return
    DllCall("SetWindowPos", "Ptr", id, "Ptr", 0, "Int", o.x, "Int", o.y, "Int", o.w, "Int", o.h, "UInt", 0x14)
}

; v0.28: 학생 목록에서 첫 학생의 상세 화면까지 염. true = 넘길 준비가 됨
Student_Open(hwnd, ByRef seq, ByRef over) {
    DoneWin := 0, DoneOld := 0
    DoneOld := FindDone()                ; Wait가 지난 선물 스캔의 결과 창을 "끝"으로 보지 않게
    If !WinFit(hwnd) {                   ; v0.32
        If (!Running || !WinActive("ahk_id " hwnd))
            StudentStop()
        GetClient(hwnd, x, y, w, h)
        If (GameRatio(hwnd) = "4:3")
            Band(Say("화면이 좁아서 창을 충분히 못 키웠어요. 게임을 16:9로 바꿔 주세요!", "화면이 좁아 창을 충분히 키우지 못했습니다. 게임을 16:9로 변경해 주십시오."), "가로 폭 " FitMin " 이상 필요 · 지금 " w " · 바꾼 뒤 F10", 8000, "", "stu_narrow", w)
        Else
            Band(Say("게임 창을 충분히 못 키웠어요. 창을 직접 키워 주세요!", "게임 창을 충분히 키우지 못했습니다. 창을 직접 키워 주십시오."), "가로 폭 " FitMin " 이상 필요 · 지금 " w " · 키운 뒤 F10", 8000, "", "stu_small", w)
        Return false
    }
    Loop, 15 {                           ; 창이 막 앞으로 나왔을 수 있어 최대 3초
        onList := IsStudentList(hwnd), seq := StudentSeq(over)
        If (onList || seq > 0 || !Wait(200, hwnd))
            Break
    }
    If (!Running || !WinActive("ahk_id " hwnd))
        StudentStop()
    If (!onList && seq >= 2)             ; 멈췄다가 이어 하는 경우: 보던 학생부터
        Return true
    If (!onList && seq = 1 && HasBack(hwnd)) {      ; 상세 화면이 열려 있음 → 목록으로
        LockMouse(true)
        ClickAt(hwnd, 0.044, WY(hwnd, 0.029))
        LockMouse(false)
        onList := WaitList(hwnd, 4000)
        If (onList)                      ; v0.31: 전환이 끝나기 전에 누르면 먹지 않음
            WaitStable(hwnd, sig), Wait(BackMs, hwnd)
    }
    If (!onList) {
        If (!Running || !WinActive("ahk_id " hwnd))
            StudentStop()
        Band(Say("어라? 학생 목록이 안 보여요. 게임에서 학생 목록을 열어 주세요!", "학생 목록이 확인되지 않습니다. 게임에서 학생 목록을 열어 주십시오."), "학생 목록을 연 뒤 F10", 6000, "", "stu_nolist")
        Return false
    }

    Band(Say("필터와 검색을 풀고 첫 학생부터 시작할게요!", "필터와 검색을 초기화하고 첫 학생부터 시작합니다."), "마우스 잠금 중 · F10 중지", 0, "", "stu_reset")
    LockMouse(true)
    ok := StudentFilter(hwnd)
    LockMouse(false)
    If (!Running || !WinActive("ahk_id " hwnd))
        StudentStop()
    If (!ok || !WaitList(hwnd, 4000)) {
        If (!Running || !WinActive("ahk_id " hwnd))
            StudentStop()
        Band(Say("어라? 필터를 못 풀었어요. 설정 창이 열려 있으면 닫아 주세요!", "필터를 초기화하지 못했습니다. 설정 창이 열려 있으면 닫아 주십시오."), "학생 목록을 연 뒤 F10", 6000, "", "stu_nofilter")
        Return false
    }

    ; v0.29: 맨 위로 올리지 않음 — 필터 초기화가 목록을 맨 위로 보냄. 휠을 굴리면 튕김 때문에 아래 클릭이 먹지 않음
    Loop, 2 {                            ; 첫 학생. 목록이 그대로면 한 번 더
        If !WaitStable(hwnd, sig)        ; v0.29: 목록이 움직이는 중이면 멈출 때까지(최대 StableMax)
            StudentStop()
        seq := StudentSeq(over)
        LockMouse(true)
        ClickAt(hwnd, L_First.x, WY(hwnd, L_First.y))
        MoveOut(hwnd)
        LockMouse(false)
        If StudentWait(hwnd, seq, over, 5000)
            Return true
        If (!Running || !WinActive("ahk_id " hwnd))
            StudentStop()
        If !IsStudentList(hwnd)
            Break
    }
    Band(Say("어라? 첫 학생이 안 읽혀요. 게임 화면을 확인해 주세요!", "첫 학생이 판독되지 않습니다. 게임 화면을 확인해 주십시오."), "학생 목록을 연 뒤 F10", 6000, "", "stu_nofirst")
    Return false
}

; All 탭 → (v0.31: 검색 해제) → 필터 창 → 필터 탭 → 전체 초기화 → 확인. 마우스 잠금은 부른 쪽에서
StudentFilter(hwnd) {
    Loop, 2 {
        If AllTab(hwnd)
            Break
        ClickAt(hwnd, L_All.x, WY(hwnd, L_All.y))
        If !Wait(500, hwnd)
            Return false
    }
    If !AllTab(hwnd)
        Return false
    Loop, 2 {                            ; v0.31: 돋보기 검색 해제(필터 초기화로는 안 풀림)
        If !HasSearch(hwnd)
            Break
        ClickAt(hwnd, L_FindX.x, WY(hwnd, L_FindX.y))
        If !Wait(600, hwnd)
            Return false
    }
    ratio := GameRatio(hwnd)
    If (ratio = "")                      ; 4:3·16:9가 아니면 필터 창의 버튼 자리를 모름 → 그대로 진행
        Return true
    Y := (ratio = "4:3") ? F_Y43 : F_Y169
    Loop, 2 {
        ClickAt(hwnd, F_X.filter, Y.filter)
        If (opened := WaitOkBtn(hwnd, Y.ok, true, 2000))
            Break
        If (!Wait(50, hwnd) || !IsStudentList(hwnd))
            Break
    }
    If (!opened || !Wait(300, hwnd))
        Return false
    ClickAt(hwnd, 0.114, (ratio = "4:3") ? 0.287 : 0.215)     ; 왼쪽 「필터」 탭(「정렬」이 열려 있을 수 있음)
    If !Wait(250, hwnd)
        Return false
    Loop, 2 {                            ; 두 번 눌러도 결과가 같음
        ClickAt(hwnd, F_X.reset, Y.reset)
        If !Wait(300, hwnd)
            Return false
    }
    Loop, 2 {
        ClickAt(hwnd, F_X.ok, Y.ok)
        If WaitOkBtn(hwnd, Y.ok, false, 2000)
            Return Wait(800, hwnd)       ; 목록 다시 그리기
        If !Wait(50, hwnd)
            Return false
    }
    Return false
}

; 창 폭 비율로 적은 세로 자리 → 창 높이 비율(ClickAt용)
WY(hwnd, r) {
    GetClient(hwnd, x, y, w, h)
    Return h > 0 ? r * w / h : 0
}

; 창 폭 비율로 적은 점들이 정한 색인지. pts = [[가로, 세로, R, G, B], …] → 맞은 개수
ColorHits(hwnd, pts, tol) {
    GetClient(hwnd, x, y, w, h)
    If (w <= 0 || h <= 0)
        Return 0
    s := Snap(x, y, w, h), n := 0
    For i, p in pts {
        c := DllCall("GetPixel", "Ptr", s.dc, "Int", Round(w * p[1]), "Int", Round(w * p[2]), "UInt")   ; 0x00BBGGRR
        If (Abs((c & 0xFF) - p[3]) <= tol && Abs((c >> 8 & 0xFF) - p[4]) <= tol && Abs((c >> 16 & 0xFF) - p[5]) <= tol)
            n++
    }
    SnapFree(s)
    Return n
}

; 학생 목록 화면인지: 목록 왼쪽 여백 5점 + 바깥 테두리 2점 + 정렬 버튼 2점이 모두 맞을 때(어느 탭이든)
;   안내 띠(Band)가 왼쪽 위(가로 0.02~0.49, 세로 0.034~0.144)를 덮으므로 그 안의 점은 쓰지 말 것. 카드 왼쪽 위의 압정이 가로 0.033~0.065를 덮는 것도 피함
IsStudentList(hwnd) {
    pts := [[0.0245, 0.16, 242, 252, 253], [0.0305, 0.20, 242, 252, 253], [0.0245, 0.28, 242, 252, 253], [0.0305, 0.33, 242, 252, 253], [0.0245, 0.40, 242, 252, 253]
          , [0.72, 0.0897, 244, 245, 246], [0.74, 0.0897, 244, 245, 246], [0.017, 0.20, 106, 162, 189], [0.017, 0.30, 106, 162, 189]]
    Return ColorHits(hwnd, pts, 12) = 9
}
; All 탭이 골라져 있는지: STRIKER·SPECIAL 탭의 빈 곳이 둘 다 밝은 색(All 탭 자체는 안내 띠에 가려짐)
AllTab(hwnd) {
    Return ColorHits(hwnd, [[0.505, 0.0897, 232, 243, 246], [0.527, 0.0897, 232, 243, 246]], 12) = 2
}
; v0.31: 돋보기 검색이 걸려 있는지(돋보기 버튼의 글자 양옆이 파란색 + 검색 칸이 흰색)
HasSearch(hwnd) {
    Return ColorHits(hwnd, [[0.641, 0.0897, 22, 134, 246], [0.675, 0.0897, 22, 134, 246], [0.645, 0.156, 255, 255, 255], [0.360, 0.156, 255, 255, 255]], 15) = 4
}
; 왼쪽 위 뒤로 가기 버튼(남색 동그라미)이 있는지
HasBack(hwnd) {
    Return ColorHits(hwnd, [[0.044, 0.018, 71, 99, 151], [0.044, 0.040, 71, 99, 152]], 12) = 2
}

WaitList(hwnd, ms) {
    end := A_TickCount + ms
    Loop {
        If IsStudentList(hwnd)
            Return Wait(200, hwnd)
        If (A_TickCount > end || !Wait(100, hwnd))
            Return false
    }
}

StudentLine() {
    Return Say("열심히 읽고 있어요! 게임 창은 잠시만 그대로 두세요.", "스캔 진행 중. 게임 창을 그대로 두어 주십시오.")
}

; 스캐너 창 제목의 순번. 읽는 중이 아니면 -1. over = 한 바퀴를 다 돌았는지
StudentSeq(ByRef over) {
    over := false, id := ScannerWin()
    If (!id)
        Return -1
    WinGetTitle, t, ahk_id %id%
    If !RegExMatch(t, "O)스캐너[^\[]*\[(\d+)( 끝)?\]", m)
        Return -1
    over := (m.Value(2) != "")
    Return m.Value(1) + 0
}

; 순번이 오를 때까지 기다림. 올랐으면 true
StudentWait(hwnd, ByRef seq, ByRef over, ms) {
    end := A_TickCount + ms
    While (A_TickCount < end) {
        If !ScannerWin()         ; 스캔 중에 스캐너 창을 닫음 = 취소
            ExitApp
        now := StudentSeq(over)
        If (now > seq) {
            seq := now
            Return true
        }
        If (now < 0) {           ; 스캐너에서 「스캔 끝내기」를 누름·공유가 끊김
            Running := false
            Return false
        }
        If (!Running || !WinActive("ahk_id " hwnd))
            Return false
        BandLive()               ; v0.35
        Sleep, 20
    }
    Return false
}

; 한 바퀴 끝. 스캐너가 결과를 보낼 때까지(최대 5초) 기다렸다가, 확인할 것이 있으면 스캐너, 없으면 플래너를 앞으로
StudentFinish(n) {
    Band(Say("한 바퀴 다 돌았어요! 수고하셨어요, 선생님!", "한 바퀴를 모두 확인했습니다. 수고하셨습니다, 선생님."), n "명 확인 · 결과 창으로 돌아갑니다", 0, "comp", "stu_done", n)
    end := A_TickCount + 5000
    While (StudentSeq(over) >= 0 && A_TickCount < end)
        Sleep, 50
    Sleep, 300
    If IsObject(WinOld) {               ; v0.32: 결과 창으로 가기 전에 되돌리고, 띠도 새 자리로
        WinBack()
        Band(BandCur.line, BandCur.sub, 0, "comp")
    }
    If WinActive(GameSel) {
        id := ScannerWin(), t := ""
        If (id)
            WinGetTitle, t, ahk_id %id%
        If !InStr(StrSplit(t, "¦")[1], "확인 필요")      ; v0.35: 뒤에 붙은 띠 문구는 보지 않음
            id := WinExist("Blue Archive 선물 플래너 ahk_class Chrome_WidgetWin_1")
        If (id)
            WinActivate, ahk_id %id%
    }
    Sleep, 1500
    ExitApp
}

; 중간에 멈춤. 게임 창을 벗어난 것이면 그 창을 가리지 않음
StudentStop() {
    WinBack()                            ; v0.32
    If (Running)
        Band(Say("게임 창을 벗어나서 멈췄어요!", "게임 창을 벗어나 중단했습니다."), "이어서 하려면 스캐너 창에서 「자동 넘기기 시작」", 0, "process1", "stu_left")
    Else {
        ToScanner()
        Band(Say("멈췄어요! 스캐너 창을 확인해 주세요.", "중단했습니다. 스캐너 창을 확인해 주십시오."), "이어서 하려면 스캐너 창에서 「자동 넘기기 시작」", 0, "process1", "stu_stop")
    }
    Sleep, 3500
    ExitApp
}

; ── v0.18: 게임 위 안내 띠 ──
; line 캐릭터 대사, sub 작은 글씨, ms 뒤 숨김(0 = 다음 안내까지 유지)
;   게임 창이 없거나 최소화돼 있으면 예전처럼 화면 구석 툴팁
;   key = 문구 이름표(v0.35), num = 웹 문구의 {n} 자리에 넣을 값
;   face = 캐릭터 표정(v0.21). 안 정하면 잠깐 뜨는 안내(ms > 0, 모두 중지·확인 필요)는 process1, 나머지는 process2
Band(line, sub := "", ms := 0, face := "", key := "", num := "") {
    If (key != "")               ; v0.35: 웹이 이 이름표의 문구를 보냈으면 그것으로 바꿈
        BandArg := {line: line, sub: sub, face: face, key: key, num: num}, WebPick(line, sub, face, key, num)
    Else
        BandArg := ""
    If (face = "")
        face := ms ? "process1" : "process2"
    SetTimer, BandOff, Off      ; 앞서 걸어 둔 끄기 타이머가 진행 표시를 지우지 않게
    SetTimer, BandType, Off
    gen := ++BandGen, w := 0, hGame := WinExist(GameSel)
    If (hGame)
        GetClient(hGame, x, y, w, h)
    BandSetTone()
    shown := BandHwnd && DllCall("IsWindowVisible", "Ptr", BandHwnd)
    same := shown && line = BandCur.line      ; 같은 대사면 나온 글자를 그대로 두고 이어 감
    BandCur := {line: line, sub: sub, face: face, n: same ? BandCur.n : 0, t0: same ? BandCur.t0 : A_TickCount, x: x, y: y, w: w}
    ok := (w >= 400) && BandShow(!shown, gen)
    If (gen != BandGen)          ; 그리는 사이 F10이 새 안내를 띄움
        Return
    If (!ok) {
        If (BandHwnd)
            DllCall("ShowWindow", "Ptr", BandHwnd, "Int", 0)
        ToolTip, % line (sub = "" ? "" : "`n" sub), 10, 10
    } Else {
        ToolTip
        If (!same)
            BandCur.t0 := A_TickCount      ; 미끄러져 나온 뒤부터 말함
        If (BandCur.n < StrLen(line))
            SetTimer, BandType, 40
    }
    If (ms)
        SetTimer, BandOff, -%ms%
}

; ── v0.35: 띠 문구를 웹에서 바꾸기(exe를 다시 받지 않게 — 사용자 목표) ──
; 스캐너 창 제목 뒤에 "¦이름표=대사~작은 글씨~표정¦이름표=...¦"가 있으면 그 이름표의 문구만 바꿈. 없으면 아래 코드의 기본 문구
;   비운 칸은 기본값 그대로, 작은 글씨 "-" = 지움, {n} = 숫자(몇 명·몇 번째). 말투는 웹이 테마에 맞춰 골라 보냄
;   now = 읽는 동안(scan·stu_scan) 그 문구 대신 띄움. 웹이 바꾸면 바로 따라감 → 순서·시점도 웹이 정함. 그만 띄우려면 "now="로 비워 보냄
;   한 번 받은 문구는 기억함(마지막 완료 띠는 제목이 바뀐 뒤에 뜨므로)
WebRead() {
    id := ScannerWin()
    If (!id)
        Return
    WinGetTitle, t, ahk_id %id%
    a := InStr(t, "¦"), b := InStr(t, "¦", false, 0)
    If (!a || b <= a)
        Return
    raw := SubStr(t, a + 1, b - a - 1)
    If (raw == WebRaw)
        Return
    o := {}
    For i, part in StrSplit(raw, "¦") {
        p := InStr(part, "=")
        If (p > 1)
            o[Trim(SubStr(part, 1, p - 1))] := StrSplit(SubStr(part, p + 1), "~", " ")
    }
    WebRaw := raw, WebMsgs := o
}

; 이름표에 맞는 웹 문구. 읽는 동안은 now가 먼저. 없으면 ""
WebFind(key) {
    If ((key = "scan" || key = "stu_scan") && IsObject(WebMsgs["now"]) && WebMsgs["now"][1] != "")
        Return WebMsgs["now"]
    Return WebMsgs[key]
}

WebPick(ByRef line, ByRef sub, ByRef face, key, num) {
    WebRead()
    m := WebFind(key), BandNow := IsObject(WebMsgs["now"]) ? WebMsgs["now"][1] "~" WebMsgs["now"][2] "~" WebMsgs["now"][3] : ""
    If !IsObject(m)
        Return
    If (m[1] != "")
        line := StrReplace(m[1], "{n}", num)
    If (m[2] = "-")
        sub := ""
    Else If (m[2] != "" && !(num = "" && InStr(m[2], "{n}")))      ; 넣을 숫자가 아직 없으면 기본 작은 글씨
        sub := StrReplace(m[2], "{n}", num)
    f := m[3]
    If f in start,process1,process2,comp
        face := f
}

; 읽는 동안 웹이 now를 바꿨으면 띠를 다시 그림(기다리는 반복에서 부름)
BandLive() {
    If (!IsObject(BandArg) || (BandArg.key != "scan" && BandArg.key != "stu_scan"))
        Return
    WebRead()
    o := WebMsgs["now"], s := IsObject(o) ? o[1] "~" o[2] "~" o[3] : ""
    If !(s == BandNow)
        Band(BandArg.line, BandArg.sub, 0, BandArg.face, BandArg.key, BandArg.num)
}

; v0.23: 대사를 시간에 맞춰 이어서 그림(늦게 불려도 그만큼 한꺼번에 나옴)
BandType:
    Critical
    BandCur.n := Min(StrLen(BandCur.line), Floor((A_TickCount - BandCur.t0) / 1000 * BandCps))
    If (!BandShow(false, BandGen) || BandCur.n >= StrLen(BandCur.line))
        SetTimer, BandType, Off
Return

; v0.19: 스캐너 창 제목(index.html의 document.title)에 "· Plana"가 있으면 보라. 창을 못 찾으면 앞서 정한 색 유지
BandSetTone() {
    id := ScannerWin()
    If (!id)
        Return
    WinGetTitle, t, ahk_id %id%
    BandTone := InStr(t, "스캐너 · Plana") ? "plana" : "arona"
}

; v0.22: 테마에 맞는 말투 고르기(아로나 해요체, 프라나 합니다체 — 웹 GUIDE_SAY와 같은 규칙). 대사(큰 글씨)에만 쓰고, 작은 글씨(진행 상황·조작 안내)는 공통
Say(arona, plana) {
    BandSetTone()
    Return (BandTone = "plana") ? plana : arona
}

; 스캔하는 동안의 대사. 화면이 넘어가도 같은 대사라 다시 출력되지 않음
BandScan() {
    Return Say("열심히 읽고 있어요! 마우스는 잠시만 그대로 두세요.", "스캔 진행 중. 마우스를 움직이지 말아 주십시오.")
}

BandHold() {
    Return "마우스를 움직이지 마세요 · F10 중지"
}

BandOff:
    SetTimer, BandType, Off
    ToolTip
    If (BandHwnd)
        DllCall("ShowWindow", "Ptr", BandHwnd, "Int", 0)
Return

; 띠를 그려 게임 창(클라이언트 왼쪽 위 x, y, 폭 w) 위에 띄움. 크기·위치는 모두 폭 비율이라 4:3·16:9에서 같은 모양
;   가로 0.02~0.49, 세로 폭의 0.060~0.144(4:3 높이의 8~19%, 16:9 11~26%) — 목록(가로 0.52~)·필터 체크(세로 0.38~)와 안 겹침
;   v0.21: 캐릭터 머리는 띠 위로 폭의 0.026만큼(세로 0.034~) 솟음
;   내용은 BandCur. slide = 왼쪽 끝에서 미끄러져 나옴, gen = 부른 때의 BandGen
BandShow(slide, gen) {
    x := BandCur.x, y := BandCur.y, w := BandCur.w
    s := BandBitmap(w, BandCur.line, BandCur.n, BandCur.sub, BandCur.face, bw, bh, up)
    If (!s)
        Return false
    If (!BandHwnd) {
        ; 0x80000 = 반투명 창, 0x20 = 클릭 통과, 0x08000000 = 포커스 안 가져감
        Gui, Band:New, +HwndBandHwnd -Caption +AlwaysOnTop +ToolWindow +E0x08080020
        Gui, Band:Show, NA x0 y0 w10 h10, BandOverlay
    }
    ; v0.19: 게임 창 왼쪽 끝에서 미끄러져 나옴. 창 모드에서 옆의 다른 창·모니터 위를 지나가지 않게, 게임 창 밖에 있는 만큼(cut) 잘라서 그림
    to := Round(w * 0.02), px := slide ? 1 - bw : to, start := A_TickCount
    ok := true
    Loop {
        If (gen != BandGen)
            Break
        If (slide) {
            p := Min(1, (A_TickCount - start) / BandMs)
            px := Max(1 - bw, Round(-bw + (to + bw) * (1 - (1 - p) ** 3)))   ; 빠르게 들어와 끝에서 부드럽게 멈춤
        }
        cut := Max(0, -px)
        VarSetCapacity(pd, 8, 0), NumPut(x + px + cut, pd, 0, "Int"), NumPut(y + Round(w * 0.060) - up, pd, 4, "Int")
        VarSetCapacity(sz, 8, 0), NumPut(bw - cut, sz, 0, "Int"), NumPut(bh, sz, 4, "Int")
        VarSetCapacity(ps, 8, 0), NumPut(cut, ps, 0, "Int")
        ok := DllCall("UpdateLayeredWindow", "Ptr", BandHwnd, "Ptr", 0, "Ptr", &pd, "Ptr", &sz, "Ptr", s.dc, "Ptr", &ps, "UInt", 0, "UInt*", 0x01F00000, "UInt", 2)   ; 전체 불투명도 240/255
        If (A_Index = 1)
            DllCall("SetWindowPos", "Ptr", BandHwnd, "Ptr", -1, "Int", 0, "Int", 0, "Int", 0, "Int", 0, "UInt", 0x53)   ; 항상 위 + 보이기(위치·크기·포커스는 그대로)
        If (!ok || px >= to)
            Break
        If DllCall("dwmapi\DwmFlush")   ; 다음 화면 갱신까지 대기. 안 되면 10ms
            Sleep, 10
    }
    SnapFree(s)
    Return ok
}

; 띠 그림(GDI+ → 32비트 비트맵). 돌려준 값은 SnapFree로 정리
; bw·bh = 그림 전체 크기, up = 띠 위로 솟은 부분의 높이
BandBitmap(w, line, n, sub, face, ByRef bw, ByRef bh, ByRef up) {
    Static Tok := 0
    If (!Tok) {
        DllCall("LoadLibrary", "Str", "gdiplus", "Ptr")
        VarSetCapacity(si, 24, 0), NumPut(1, si, 0, "UInt")
        If DllCall("gdiplus\GdiplusStartup", "Ptr*", Tok, "Ptr", &si, "Ptr", 0)
            Return 0
    }
    bw := Round(w * 0.47), bh := Round(w * 0.084), up := 0, cw := 0
    img := BandFace(BandTone "_" face, iw, ih)
    If (img)
        up := Round(w * 0.026), cw := Round((bh + up) * iw / ih)
    full := bh + up
    VarSetCapacity(bi, 40, 0), NumPut(40, bi, 0, "UInt"), NumPut(bw, bi, 4, "Int"), NumPut(-full, bi, 8, "Int"), NumPut(1, bi, 12, "UShort"), NumPut(32, bi, 14, "UShort")
    dc  := DllCall("CreateCompatibleDC", "Ptr", 0, "Ptr"), bits := 0, g := 0
    hbm := DllCall("CreateDIBSection", "Ptr", dc, "Ptr", &bi, "UInt", 0, "Ptr*", bits, "Ptr", 0, "UInt", 0, "Ptr")
    obm := DllCall("SelectObject", "Ptr", dc, "Ptr", hbm, "Ptr")
    DllCall("gdiplus\GdipCreateFromHDC", "Ptr", dc, "Ptr*", g)
    DllCall("gdiplus\GdipSetSmoothingMode", "Ptr", g, "Int", 4)
    DllCall("gdiplus\GdipSetTextRenderingHint", "Ptr", g, "Int", 4)

    DllCall("gdiplus\GdipTranslateWorldTransform", "Ptr", g, "Float", 0, "Float", up, "Int", 0)   ; 아래 좌표는 띠의 왼쪽 위가 0,0

    ; 게임의 아이템 이름 칸처럼 기울어진 판
    r := w * 0.004, sk := bh * 0.165
    ;   v0.19: 테마 색(플래너 머리말 --h1~h3 계열을 흰 글씨가 읽히게 진하게), 왼쪽 → 오른쪽으로 밝아짐
    pla := (BandTone = "plana")
    BandQuad(g, pla ? 0xFF4A3FA8 : 0xFF1560B0, pla ? 0xFF9A72D6 : 0xFF2196E8, r, sk + r, bw - r, bw - sk - r, r, bh - r, r)

    tx := sk + w * 0.018, tw := bw - tx - sk - w * 0.012 - cw
    ;   v0.23: 줄 나누기는 전체 대사로 한 번만 정함(글자가 나오는 중에 줄이 바뀌지 않게). n글자까지만 그림
    Static Key := "", Lines, Px
    If (Key != w "|" tw "|" line)
        Lines := BandWrap(g, line, w * 0.0205, tw, Px), Key := w "|" tw "|" line
    ty := bh * (Lines.Length() > 1 ? 0.035 : 0.20), left := n
    For i, t in Lines {
        If (left > 0)
            BandText(g, SubStr(t, 1, left), Px, 1, tx - sk * (i - 1) * 0.3, ty + (i - 1) * Px * 1.32, w, 0xFFFFFFFF)
        left -= StrLen(t) + 1      ; 줄이 바뀐 자리의 띄어쓰기 한 글자
    }
    BandText(g, sub, w * 0.0145, 0, tx - sk * 0.6, bh * 0.725, tw, pla ? 0xFFEAE2FF : 0xFFD6F1FF)

    If (img) {   ; v0.21: 오른쪽 끝, 아래는 띠 바닥에 맞춤
        DllCall("gdiplus\GdipSetInterpolationMode", "Ptr", g, "Int", 7)
        DllCall("gdiplus\GdipSetPixelOffsetMode", "Ptr", g, "Int", 2)
        DllCall("gdiplus\GdipDrawImageRectI", "Ptr", g, "Ptr", img, "Int", Round(bw - sk - r * 1.5 - cw), "Int", -up, "Int", cw, "Int", full)
    }

    DllCall("gdiplus\GdipFlush", "Ptr", g, "Int", 1)
    DllCall("gdiplus\GdipDeleteGraphics", "Ptr", g)
    bh := full
    Return {dc: dc, hbm: hbm, obm: obm}
}

; v0.21: 캐릭터 그림(GDI+ 이미지, 한 번 읽으면 계속 씀). 실패하면 0. exe는 안에 든 리소스에서, .ahk로 실행하면 파일에서 읽음
BandFace(key, ByRef iw, ByRef ih) {
    Static Imgs := {}
    If !Imgs.HasKey(key) {
        img := 0
        If (A_IsCompiled) {
            StringUpper, name, key
            If (hr := DllCall("FindResource", "Ptr", 0, "Str", name, "Ptr", 10, "Ptr")) {
                size := DllCall("SizeofResource", "Ptr", 0, "Ptr", hr, "UInt")
                p := DllCall("LockResource", "Ptr", DllCall("LoadResource", "Ptr", 0, "Ptr", hr, "Ptr"), "Ptr")
                If (st := DllCall("shlwapi\SHCreateMemStream", "Ptr", p, "UInt", size, "Ptr"))
                    DllCall("gdiplus\GdipCreateBitmapFromStream", "Ptr", st, "Ptr*", img)   ; 그림이 스트림을 계속 쓰므로 놓지 않음(최대 4개)
            }
        } Else
            DllCall("gdiplus\GdipCreateBitmapFromFile", "WStr", A_ScriptDir "\images\band\" key ".png", "Ptr*", img)
        Imgs[key] := img
    }
    img := Imgs[key], iw := 0, ih := 0
    If (img) {
        DllCall("gdiplus\GdipGetImageWidth", "Ptr", img, "UInt*", iw)
        DllCall("gdiplus\GdipGetImageHeight", "Ptr", img, "UInt*", ih)
    }
    Return (iw && ih) ? img : 0
}

; 모서리가 둥근 사선 사각형: 위쪽 xa~xb, 아래쪽 xd~xc, 세로 y1~y2. 같은 색 굵은 외곽선(둥근 이음)으로 모서리를 둥글게. 색은 c1(왼쪽) → c2(오른쪽)
BandQuad(g, c1, c2, r, xa, xb, xc, xd, y2, y1) {
    br := 0, pen := 0
    VarSetCapacity(pt, 32, 0)
    For i, v in [xa, y1, xb, y1, xc, y2, xd, y2]
        NumPut(v, pt, (i - 1) * 4, "Float")
    VarSetCapacity(rf, 16, 0), NumPut(xd - r - 1, rf, 0, "Float"), NumPut(y1 - r - 1, rf, 4, "Float"), NumPut(xb - xd + 2 * r + 2, rf, 8, "Float"), NumPut(y2 - y1 + 2 * r + 2, rf, 12, "Float")
    DllCall("gdiplus\GdipCreateLineBrushFromRect", "Ptr", &rf, "UInt", c1, "UInt", c2, "Int", 0, "Int", 0, "Ptr*", br)
    DllCall("gdiplus\GdipCreatePen2", "Ptr", br, "Float", r * 2, "Int", 2, "Ptr*", pen)
    DllCall("gdiplus\GdipSetPenLineJoin", "Ptr", pen, "Int", 2)
    DllCall("gdiplus\GdipFillPolygon", "Ptr", g, "Ptr", br, "Ptr", &pt, "Int", 4, "Int", 0)
    DllCall("gdiplus\GdipDrawPolygon", "Ptr", g, "Ptr", pen, "Ptr", &pt, "Int", 4)
    DllCall("gdiplus\GdipDeletePen", "Ptr", pen)
    DllCall("gdiplus\GdipDeleteBrush", "Ptr", br)
}

; v0.23: 대사를 띄어쓰기에서 나눠 두 줄 안에 맞춤. 넘치면 글자를 줄임. px = 쓰기로 한 글자 크기
BandWrap(g, txt, size, maxW, ByRef px) {
    px := size
    Loop, 10 {
        rows := [], cur := ""
        For i, word in StrSplit(txt, " ") {
            try1 := (cur = "") ? word : cur " " word
            If (cur != "" && BandWidth(g, try1, px) > maxW)
                rows.Push(cur), cur := word
            Else
                cur := try1
        }
        rows.Push(cur)
        If (rows.Length() <= 2 && BandWidth(g, cur, px) <= maxW)
            Break
        px *= 0.95
    }
    Return rows
}

BandWidth(g, txt, px) {
    fam := 0, font := 0, fmt := 0
    DllCall("gdiplus\GdipCreateFontFamilyFromName", "WStr", "Malgun Gothic", "Ptr", 0, "Ptr*", fam)
    If (!fam)
        DllCall("gdiplus\GdipGetGenericFontFamilySansSerif", "Ptr*", fam)
    DllCall("gdiplus\GdipCreateStringFormat", "Int", 0x1000, "Int", 0, "Ptr*", fmt)
    DllCall("gdiplus\GdipCreateFont", "Ptr", fam, "Float", px, "Int", 1, "Int", 2, "Ptr*", font)
    VarSetCapacity(rc, 16, 0), VarSetCapacity(out, 16, 0)
    DllCall("gdiplus\GdipMeasureString", "Ptr", g, "WStr", txt, "Int", -1, "Ptr", font, "Ptr", &rc, "Ptr", fmt, "Ptr", &out, "Ptr", 0, "Ptr", 0)
    DllCall("gdiplus\GdipDeleteFont", "Ptr", font)
    DllCall("gdiplus\GdipDeleteStringFormat", "Ptr", fmt)
    DllCall("gdiplus\GdipDeleteFontFamily", "Ptr", fam)
    Return NumGet(out, 8, "Float")
}

; 한 줄 글자. 폭 maxW를 넘으면 들어갈 때까지 글자를 줄임
BandText(g, txt, px, style, x, y, maxW, color) {
    fam := 0, font := 0, fmt := 0, br := 0
    If (txt = "")
        Return
    DllCall("gdiplus\GdipCreateFontFamilyFromName", "WStr", "Malgun Gothic", "Ptr", 0, "Ptr*", fam)
    If (!fam)
        DllCall("gdiplus\GdipGetGenericFontFamilySansSerif", "Ptr*", fam)
    DllCall("gdiplus\GdipCreateStringFormat", "Int", 0x1000, "Int", 0, "Ptr*", fmt)   ; 줄바꿈 없음
    DllCall("gdiplus\GdipCreateSolidFill", "UInt", color, "Ptr*", br)
    VarSetCapacity(rc, 16, 0), VarSetCapacity(out, 16, 0)
    Loop, 12 {
        DllCall("gdiplus\GdipCreateFont", "Ptr", fam, "Float", px, "Int", style, "Int", 2, "Ptr*", font)
        NumPut(x, rc, 0, "Float"), NumPut(y, rc, 4, "Float"), NumPut(0, rc, 8, "Float"), NumPut(0, rc, 12, "Float")
        DllCall("gdiplus\GdipMeasureString", "Ptr", g, "WStr", txt, "Int", -1, "Ptr", font, "Ptr", &rc, "Ptr", fmt, "Ptr", &out, "Ptr", 0, "Ptr", 0)
        If (NumGet(out, 8, "Float") <= maxW || A_Index = 12)
            Break
        DllCall("gdiplus\GdipDeleteFont", "Ptr", font), font := 0, px *= 0.94
    }
    DllCall("gdiplus\GdipDrawString", "Ptr", g, "WStr", txt, "Int", -1, "Ptr", font, "Ptr", &rc, "Ptr", fmt, "Ptr", br)
    DllCall("gdiplus\GdipDeleteFont", "Ptr", font)
    DllCall("gdiplus\GdipDeleteBrush", "Ptr", br)
    DllCall("gdiplus\GdipDeleteStringFormat", "Ptr", fmt)
    DllCall("gdiplus\GdipDeleteFontFamily", "Ptr", fam)
}
