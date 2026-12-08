; HelveticLabs Studio installer (Inno Setup 6). Built by scripts/installer.mjs, which passes
; AppVersion, SourceDir and OutputDir. Per-user install, no admin rights, unsigned.

#ifndef AppVersion
  #define AppVersion "0.0.0"
#endif
#ifndef SourceDir
  #define SourceDir "..\build\HelveticLabsStudio-win32-x64"
#endif
#ifndef OutputDir
  #define OutputDir "..\dist"
#endif

#define AppName "HelveticLabs Studio"
#define AppExe "HelveticLabsStudio.exe"

[Setup]
; Same GUID as win32x64UserAppId in branding/product.json. Never change it: updates find the old
; install through it.
AppId={{69244274-868E-4A3F-8B57-09B3383417F8}
AppName={#AppName}
AppVersion={#AppVersion}
AppVerName={#AppName} {#AppVersion}
AppPublisher=HelveticLabs
AppPublisherURL=https://studio.helveticlabs.org
AppSupportURL=https://studio.helveticlabs.org
AppCopyright=HelveticLabs. Based on VSCodium (MIT).
DefaultDirName={autopf}\{#AppName}
DefaultGroupName={#AppName}
DisableProgramGroupPage=yes
DisableDirPage=auto
PrivilegesRequired=lowest
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
OutputDir={#OutputDir}
OutputBaseFilename=HelveticLabsStudio-Setup-{#AppVersion}
SetupIconFile=..\branding\icons\app.ico
WizardImageFile=..\branding\icons\installer-wizard.bmp
WizardSmallImageFile=..\branding\icons\installer-small.bmp
WizardStyle=modern
Compression=lzma2/max
SolidCompression=yes
UninstallDisplayIcon={app}\{#AppExe}
UninstallDisplayName={#AppName}
AppMutex=helveticlabsstudio
CloseApplications=yes
ChangesEnvironment=yes
ChangesAssociations=yes
VersionInfoVersion={#AppVersion}
VersionInfoProductName={#AppName}
VersionInfoCompany=HelveticLabs

[Languages]
Name: "english"; MessagesFile: "compiler:Default.isl"
Name: "german"; MessagesFile: "compiler:Languages\German.isl"

[CustomMessages]
english.OtherTasks=Other:
german.OtherTasks=Weitere:
english.ContextMenu=Add "Open with {#AppName}" to the Explorer context menu
german.ContextMenu=„Mit {#AppName} öffnen“ zum Explorer-Kontextmenü hinzufügen
english.AddToPath=Add the "studio" command to PATH (reopen terminals afterwards)
german.AddToPath=Befehl „studio“ zum PATH hinzufügen (Terminals danach neu öffnen)
english.OpenWith=Open with {#AppName}
german.OpenWith=Mit {#AppName} öffnen

[Tasks]
Name: "desktopicon"; Description: "{cm:CreateDesktopIcon}"; GroupDescription: "{cm:AdditionalIcons}"; Flags: unchecked
Name: "contextmenu"; Description: "{cm:ContextMenu}"; GroupDescription: "{cm:OtherTasks}"
Name: "addtopath"; Description: "{cm:AddToPath}"; GroupDescription: "{cm:OtherTasks}"

[InstallDelete]
; An update replaces the whole app folder content, so no stale files from the old version remain.
Type: filesandordirs; Name: "{app}\resources"
Type: filesandordirs; Name: "{app}\locales"

[Files]
Source: "{#SourceDir}\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs

[Icons]
Name: "{autoprograms}\{#AppName}"; Filename: "{app}\{#AppExe}"; AppUserModelID: "HelveticLabs.Studio"
Name: "{autodesktop}\{#AppName}"; Filename: "{app}\{#AppExe}"; Tasks: desktopicon; AppUserModelID: "HelveticLabs.Studio"

[Registry]
; "Open with" for files, folders and the folder background (Windows 11: under "Show more options").
Root: HKCU; Subkey: "Software\Classes\*\shell\HelveticLabsStudio"; ValueType: expandsz; ValueName: ""; ValueData: "{cm:OpenWith}"; Tasks: contextmenu; Flags: uninsdeletekey
Root: HKCU; Subkey: "Software\Classes\*\shell\HelveticLabsStudio"; ValueType: expandsz; ValueName: "Icon"; ValueData: "{app}\{#AppExe}"; Tasks: contextmenu
Root: HKCU; Subkey: "Software\Classes\*\shell\HelveticLabsStudio\command"; ValueType: expandsz; ValueName: ""; ValueData: """{app}\{#AppExe}"" ""%1"""; Tasks: contextmenu
Root: HKCU; Subkey: "Software\Classes\directory\shell\HelveticLabsStudio"; ValueType: expandsz; ValueName: ""; ValueData: "{cm:OpenWith}"; Tasks: contextmenu; Flags: uninsdeletekey
Root: HKCU; Subkey: "Software\Classes\directory\shell\HelveticLabsStudio"; ValueType: expandsz; ValueName: "Icon"; ValueData: "{app}\{#AppExe}"; Tasks: contextmenu
Root: HKCU; Subkey: "Software\Classes\directory\shell\HelveticLabsStudio\command"; ValueType: expandsz; ValueName: ""; ValueData: """{app}\{#AppExe}"" ""%V"""; Tasks: contextmenu
Root: HKCU; Subkey: "Software\Classes\directory\background\shell\HelveticLabsStudio"; ValueType: expandsz; ValueName: ""; ValueData: "{cm:OpenWith}"; Tasks: contextmenu; Flags: uninsdeletekey
Root: HKCU; Subkey: "Software\Classes\directory\background\shell\HelveticLabsStudio"; ValueType: expandsz; ValueName: "Icon"; ValueData: "{app}\{#AppExe}"; Tasks: contextmenu
Root: HKCU; Subkey: "Software\Classes\directory\background\shell\HelveticLabsStudio\command"; ValueType: expandsz; ValueName: ""; ValueData: """{app}\{#AppExe}"" ""%V"""; Tasks: contextmenu
; URL protocol (product.json urlProtocol): sign-in callbacks of extensions land here.
Root: HKCU; Subkey: "Software\Classes\helveticlabs-studio"; ValueType: string; ValueName: ""; ValueData: "URL:helveticlabs-studio"; Flags: uninsdeletekey
Root: HKCU; Subkey: "Software\Classes\helveticlabs-studio"; ValueType: string; ValueName: "URL Protocol"; ValueData: ""
Root: HKCU; Subkey: "Software\Classes\helveticlabs-studio\shell\open\command"; ValueType: string; ValueName: ""; ValueData: """{app}\{#AppExe}"" --open-url -- ""%1"""

[Run]
Filename: "{app}\{#AppExe}"; Description: "{cm:LaunchProgram,{#AppName}}"; Flags: nowait postinstall skipifsilent

[Code]
const
  EnvKey = 'Environment';

function PathContains(const Paths, Dir: string): Boolean;
begin
  Result := Pos(';' + Uppercase(Dir) + ';', ';' + Uppercase(Paths) + ';') > 0;
end;

procedure AddToUserPath(const Dir: string);
var
  Paths: string;
begin
  if not RegQueryStringValue(HKCU, EnvKey, 'Path', Paths) then
    Paths := '';
  if PathContains(Paths, Dir) then
    exit;
  if (Paths <> '') and (Copy(Paths, Length(Paths), 1) <> ';') then
    Paths := Paths + ';';
  RegWriteExpandStringValue(HKCU, EnvKey, 'Path', Paths + Dir);
end;

procedure RemoveFromUserPath(const Dir: string);
var
  Paths, Rest, Part, Kept: string;
  P: Integer;
begin
  if not RegQueryStringValue(HKCU, EnvKey, 'Path', Paths) then
    exit;
  if not PathContains(Paths, Dir) then
    exit;
  Rest := Paths;
  Kept := '';
  while Rest <> '' do
  begin
    P := Pos(';', Rest);
    if P = 0 then
    begin
      Part := Rest;
      Rest := '';
    end
    else
    begin
      Part := Copy(Rest, 1, P - 1);
      Rest := Copy(Rest, P + 1, Length(Rest));
    end;
    if (Part <> '') and (CompareText(Part, Dir) <> 0) then
    begin
      if Kept <> '' then
        Kept := Kept + ';';
      Kept := Kept + Part;
    end;
  end;
  RegWriteExpandStringValue(HKCU, EnvKey, 'Path', Kept);
end;

procedure CurStepChanged(CurStep: TSetupStep);
begin
  if (CurStep = ssPostInstall) and WizardIsTaskSelected('addtopath') then
    AddToUserPath(ExpandConstant('{app}\bin'));
end;

procedure CurUninstallStepChanged(CurUninstallStep: TUninstallStep);
begin
  if CurUninstallStep = usPostUninstall then
    RemoveFromUserPath(ExpandConstant('{app}\bin'));
end;
