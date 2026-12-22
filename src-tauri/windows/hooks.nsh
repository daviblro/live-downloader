; The app was called "Live Downloader" up to version 1.5.0, and then "DB Live
; Downloader". The installer stores its registry keys and shortcuts under the
; product name, so without these steps the renamed app would be installed next
; to the old one. Updates keep the old folder, so pinned shortcuts and the
; startup entry still find the program.
;
; This file is read before the installer defines its own names, which the
; function below needs. Keep them the same as in tauri.conf.json.
!define NEWNAME "SimpleStreamRec"
!define VENDORKEY "Software\livedownloader"
!define UNINSTALLROOT "Software\Microsoft\Windows\CurrentVersion\Uninstall"

; Sets $R8 to the folder of a version with an old name, or to "" if there is none.
!macro FindOldVersion oldName
  StrCpy $R8 ""
  ReadRegStr $R9 HKCU "${UNINSTALLROOT}\${oldName}" "MainBinaryName"
  ${If} $R9 != ""
    ReadRegStr $R8 HKCU "${VENDORKEY}\${oldName}" ""
    ${IfNot} ${FileExists} "$R8\$R9"
      StrCpy $R8 ""
    ${EndIf}
  ${EndIf}
!macroend

; Installers with a window start with the old folder already selected.
!define MUI_CUSTOMFUNCTION_GUIINIT UseOldVersionFolder
Function UseOldVersionFolder
  !insertmacro FindOldVersion "DB Live Downloader"
  ${If} $R8 == ""
    !insertmacro FindOldVersion "Live Downloader"
  ${EndIf}
  ${If} $R8 != ""
  ${AndIf} $INSTDIR == "$LOCALAPPDATA\${NEWNAME}"
    StrCpy $INSTDIR $R8
  ${EndIf}
FunctionEnd

; Renames a shortcut to the old version, or removes it if the new one exists.
!macro RenameOldShortcut folder oldName
  !insertmacro IsShortcutTarget "${folder}\${oldName}.lnk" "$INSTDIR\${MAINBINARYNAME}.exe"
  Pop $0
  ${If} $0 = 1
    ${If} ${FileExists} "${folder}\${PRODUCTNAME}.lnk"
      Delete "${folder}\${oldName}.lnk"
    ${Else}
      Rename "${folder}\${oldName}.lnk" "${folder}\${PRODUCTNAME}.lnk"
    ${EndIf}
  ${EndIf}
!macroend

!macro ReplaceOldVersion oldName
  !insertmacro FindOldVersion "${oldName}"
  ${If} $R8 == $INSTDIR
    !insertmacro RenameOldShortcut "$SMPROGRAMS" "${oldName}"
    !insertmacro RenameOldShortcut "$DESKTOP" "${oldName}"
    DeleteRegKey HKCU "${UNINSTALLROOT}\${oldName}"
    DeleteRegKey HKCU "${VENDORKEY}\${oldName}"
  ${ElseIf} $R8 != ""
    ; Another folder was chosen: remove the old version, but keep its data.
    ExecWait '"$R8\uninstall.exe" /S _?=$R8'
    Delete "$R8\uninstall.exe"
    RMDir "$R8"
    DeleteRegKey HKCU "${VENDORKEY}\${oldName}"
  ${EndIf}
!macroend

!macro NSIS_HOOK_PREINSTALL
  ; Silent installs have no window, so the folder is not selected yet.
  ${If} ${Silent}
    Call UseOldVersionFolder
    ${If} $INSTDIR != $OUTDIR
      StrCpy $R9 $OUTDIR
      SetOutPath $INSTDIR
      RMDir $R9 ; Only removes the folder if it is empty.
    ${EndIf}
  ${EndIf}
!macroend

!macro NSIS_HOOK_POSTINSTALL
  !insertmacro ReplaceOldVersion "DB Live Downloader"
  !insertmacro ReplaceOldVersion "Live Downloader"

  ; Show the current icon on existing shortcuts (SHCNE_ASSOCCHANGED).
  System::Call 'shell32::SHChangeNotify(i 0x08000000, i 0, p 0, p 0)'
  DetailPrint "${PRODUCTNAME} installed for the current Windows user."
!macroend

!macro NSIS_HOOK_PREUNINSTALL
  DetailPrint "Preparing to remove ${PRODUCTNAME}. User recordings are preserved."
  ; The app renames its old startup entry when it first opens. Remove the entry
  ; here in case the app was never opened after the update.
  ${If} $UpdateMode <> 1
    DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "DB Live Downloader"
    DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "Live Downloader"
  ${EndIf}
!macroend
