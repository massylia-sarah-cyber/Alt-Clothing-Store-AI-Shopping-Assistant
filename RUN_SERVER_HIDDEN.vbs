' Start the VESPER local API with no console window.
' Safe to run repeatedly: skips startup if the API is already answering.
Const PROJECT = "C:\Users\aitya\Documents\personal projects\Ai agent"

Set sh = CreateObject("WScript.Shell")
sh.CurrentDirectory = PROJECT

Dim alreadyRunning
alreadyRunning = False
On Error Resume Next
Set http = CreateObject("MSXML2.XMLHTTP")
http.open "GET", "http://127.0.0.1:8000/api/stats", False
http.send
alreadyRunning = (http.Status = 200)
On Error GoTo 0

If Not alreadyRunning Then
  sh.Run "python server.py", 0, False
End If
