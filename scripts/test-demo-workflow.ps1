param([Parameter(Mandatory)][string]$ApiBase)

$ErrorActionPreference = 'Stop'

function Invoke-Api {
    param([string]$Method, [string]$Path, [object]$Body, [string]$Token)
    $parameters = @{ Method = $Method; Uri = "$ApiBase$Path" }
    if ($Token) { $parameters.Headers = @{ Authorization = "Bearer $Token" } }
    if ($null -ne $Body) {
        $parameters.ContentType = 'application/json'
        $parameters.Body = ConvertTo-Json $Body -Depth 10 -Compress
    }
    Invoke-RestMethod @parameters
}

function Assert-Status {
    param([int]$Status, [scriptblock]$Request)
    try { & $Request | Out-Null }
    catch {
        if ($_.Exception.Response -and [int]$_.Exception.Response.StatusCode -eq $Status) { return }
        throw
    }
    throw "Expected HTTP $Status"
}

$suffix = [guid]::NewGuid().ToString('N').Substring(0, 10)
$instructorEmail = "instructor-$suffix@example.test"
$studentEmail = "student-$suffix@example.test"
$password = 'LocalDemo!12345'
$admin = (Invoke-Api Post '/auth/login' @{email='admin@learnai.com'; password='Admin@123'}).accessToken
$catalogue = Invoke-Api Get '/courses'
if (!$catalogue.Count) { throw 'Expected seeded courses in the public catalogue' }

$newInstructor = @{name='Test Instructor'; email=$instructorEmail; password=$password; role='INSTRUCTOR'}
Assert-Status 400 { Invoke-Api Post '/auth/register' $newInstructor }
Invoke-Api Post '/admin/users' $newInstructor $admin | Out-Null
$instructor = (Invoke-Api Post '/auth/login' @{email=$instructorEmail; password=$password}).accessToken
$student = (Invoke-Api Post '/auth/register' @{name='Test Student'; email=$studentEmail; password=$password}).accessToken
Assert-Status 403 { Invoke-Api Get '/admin/stats' $null $student }
Assert-Status 400 { Invoke-Api Post '/auth/register' @{name='Invalid Admin'; email="admin-$suffix@example.test"; password=$password; role='ADMIN'} }
Write-Output 'PASS admin instructor creation and role authorization'

$course = Invoke-Api Post '/courses' @{title="Assessment Demo $suffix"; description='Java access modifiers and class design'} $instructor
$coursePath = "/courses/$($course.id)"
Assert-Status 404 { Invoke-Api Get $coursePath $null $student }
$module = Invoke-Api Post "$coursePath/modules" @{title='Object orientation'; position=1} $instructor
$lesson = Invoke-Api Post "/modules/$($module.id)/lessons" @{title='Access modifiers'; content='The private modifier restricts access to the enclosing top-level class and its nested classes.'} $instructor
$questions = @(
    @{text='Which modifier restricts access to the declaring class?'; options=@('private','public','static','final'); correct='A'; explanation='Private members are accessible only within the enclosing top-level class and its nested classes.'; difficulty=1; topic='Encapsulation'},
    @{text='Which keyword declares no access restrictions?'; options=@('public','private','static','protected'); correct='A'; explanation='Public members can be accessed where their declaring type is accessible.'; difficulty=1; topic='Encapsulation'},
    @{text='What is the default access level when no modifier is supplied?'; options=@('Package access','Private','Protected','Public'); correct='A'; explanation='A member without an access modifier has package access.'; difficulty=2; topic='Encapsulation'},
    @{text='Why make a mutable field private?'; options=@('To control changes through methods','To make it constant','To share it across instances','To make it abstract'); correct='A'; explanation='Methods can verify invariants before modifying state.'; difficulty=2; topic='Encapsulation'},
    @{text='Which method can validate changes to a private non-final field?'; options=@('A setter that checks its argument','An unrelated class method','A field declaration in a sibling class','A type parameter bound'); correct='A'; explanation='A validating setter controls changes at the class boundary.'; difficulty=3; topic='Encapsulation'},
    @{text='What should a constructor do before storing a mutable list?'; options=@('Make a defensive copy','Expose the same list publicly','Declare the list variable final only','Store a raw list instead'); correct='A'; explanation='Copying prevents the caller from modifying the stored list through an alias.'; difficulty=3; topic='Encapsulation'}
)
$quiz = Invoke-Api Post "/lessons/$($lesson.id)/quizzes" @{title='Encapsulation practice'; questions=$questions} $instructor
$quizPath = "/quizzes/$($quiz.id)"
Invoke-Api Patch "$quizPath/status" @{status='PUBLISHED'} $instructor | Out-Null
Invoke-Api Patch "$coursePath/publication" @{publication='PENDING'} $instructor | Out-Null
Assert-Status 400 { Invoke-Api Patch "$coursePath/publication" @{publication='APPROVED'} $instructor }
Invoke-Api Patch "$coursePath/publication" @{publication='APPROVED'} $admin | Out-Null
Invoke-Api Patch "$coursePath/publication" @{publication='PUBLISHED'} $instructor | Out-Null
Invoke-Api Post "$coursePath/enroll" @{} $student | Out-Null
$progress = Invoke-Api Put "/lessons/$($lesson.id)/progress" @{percentWatched=100; positionSeconds=0} $student
if (!$progress.completed) { throw 'Lesson completion did not persist' }
Write-Output 'PASS course authoring, approval, publication, enrollment and lesson completion'

foreach ($answerCorrectly in @($false, $true)) {
    $view = Invoke-Api Post "$quizPath/adaptive/start" @{} $student
    $difficulty = @()
    $questionsSeen = @()
    while ($view.next) {
        $next = $view.next
        if ($next.text -in $questionsSeen) { throw 'Adaptive question repeated within an attempt' }
        $questionsSeen += $next.text
        $difficulty += $next.difficulty
        $correct = ($questions | Where-Object text -eq $next.text).options[0]
        $answer = $correct
        if (!$answerCorrectly) { $answer = ($next.options | Where-Object { $_ -ne $correct })[0] }
        $view = Invoke-Api Post "$quizPath/adaptive/$($view.attemptId)/answer" @{index=$next.index; answer=$answer} $student
    }
    if ($answerCorrectly -and $view.result.percent -ne 100) { throw 'Expected the reassessment to score 100%' }
    if (!$answerCorrectly -and ($view.result.percent -ne 0 -or ($difficulty | Select-Object -Unique).Count -lt 2)) {
        throw 'Expected incorrect answers to reduce the difficulty and score 0%'
    }
    if (!$answerCorrectly) {
        $report = Invoke-Api Get '/me/assessment-analysis' $null $student
        if ($report.topics[0].status -ne 'Weak') { throw 'Expected a weak topic after the first assessment' }
        $plan = Invoke-Api Get '/me/recommendations' $null $student
        if (!($plan.steps.text -match 'Encapsulation')) { throw 'Study plan is missing the weak topic' }
    }
}
$report = Invoke-Api Get '/me/assessment-analysis' $null $student
if ($report.history.Count -ne 2 -or $report.history[0].change -ne 100) { throw 'Expected both attempts and a 100-point improvement' }
$rows = Invoke-Api Get "$coursePath/analytics" $null $instructor
if ($rows[0].completionPercent -ne 100) { throw 'Instructor analytics did not show lesson completion' }
$stats = Invoke-Api Get '/admin/stats' $null $admin
if ($stats.users -lt 5) { throw 'Admin statistics omitted test accounts' }
Write-Output 'PASS adaptive grading, topic analysis, study recommendations, reassessment and role dashboards'

