Option Explicit

Const APP_VERSION = "2026-09-13-apisr-cuda"

Dim shell, fileSystem, scriptDirectory, nodePath, appUrl, command, attempt, testMode
Set shell = CreateObject("WScript.Shell")
Set fileSystem = CreateObject("Scripting.FileSystemObject")

scriptDirectory = fileSystem.GetParentFolderName(WScript.ScriptFullName)
appUrl = "http://localhost:4130/"
testMode = WScript.Arguments.Named.Exists("test")

If Not IsAppReady(appUrl) Then
  StopExistingServer scriptDirectory

  nodePath = shell.ExpandEnvironmentStrings("%ProgramFiles%") & "\nodejs\node.exe"
  If Not fileSystem.FileExists(nodePath) Then
    nodePath = "node"
  End If

  command = Quote(nodePath) & " " & Quote(scriptDirectory & "\src\server.js")
  shell.Run command, 0, False

  For attempt = 1 To 40
    WScript.Sleep 250
    If IsAppReady(appUrl) Then Exit For
  Next
End If

If IsAppReady(appUrl) Then
  If testMode Then
    WScript.Echo "READY"
  Else
    shell.Run appUrl, 1, False
  End If
Else
  If testMode Then
    WScript.Echo "NOT_READY"
    WScript.Quit 1
  Else
    MsgBox "Kraken GIF Optimizer n'a pas pu demarrer. Verifie que Node.js est installe.", 16, "Kraken GIF Optimizer"
  End If
End If

Function IsAppReady(url)
  Dim request
  On Error Resume Next
  Set request = CreateObject("WinHttp.WinHttpRequest.5.1")
  request.SetTimeouts 500, 500, 500, 500
  request.Open "GET", url & "api/status", False
  request.Send
  IsAppReady = (request.Status = 200 _
    And InStr(1, request.ResponseText, """tools""", 1) > 0 _
    And InStr(1, request.ResponseText, """appVersion"": """ & APP_VERSION & """", 1) > 0)
  If Err.Number <> 0 Then
    Err.Clear
    IsAppReady = False
  End If
  On Error GoTo 0
End Function

Sub StopExistingServer(appDirectory)
  Dim service, processes, process, expectedPath, commandLine
  On Error Resume Next
  Set service = GetObject("winmgmts:\\.\root\cimv2")
  expectedPath = LCase(appDirectory & "\src\server.js")
  Set processes = service.ExecQuery("SELECT ProcessId, CommandLine FROM Win32_Process WHERE Name = 'node.exe'")

  For Each process In processes
    commandLine = ""
    If Not IsNull(process.CommandLine) Then
      commandLine = LCase(CStr(process.CommandLine))
    End If
    If InStr(1, commandLine, expectedPath, 1) > 0 Then
      process.Terminate
    End If
  Next

  WScript.Sleep 600
  On Error GoTo 0
End Sub

Function Quote(value)
  Quote = Chr(34) & value & Chr(34)
End Function
