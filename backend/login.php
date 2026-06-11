<?php
session_start();

// Accept both fetch (JSON) and normal form POST. If it's a form post, do a header redirect.

function readBody()
{
    $raw = file_get_contents('php://input');
    $json = json_decode($raw, true);
    if (is_array($json)) return $json;
    if (!empty($_POST)) return $_POST;
    return [];
}

require_once __DIR__ . '/config/database.php';
require_once __DIR__ . '/models/Teacher.php';

$database = new Database();
$db = $database->getConnection();
$teacher = new Teacher($db);

$data = readBody();
$email = trim($data['email'] ?? '');
$password = $data['password'] ?? '';

if ($email === '' || $password === '') {
    if (!empty($_POST)) {
        header('Location: /index.php');
        exit;
    }
    header('Content-Type: application/json');
    http_response_code(400);
    echo json_encode(['success' => false, 'message' => 'Email and password are required']);
    exit;
}

$ok = $teacher->login($email, $password);
if ($ok === true) {
    if (!$teacher->approved) {
        if (!empty($_POST)) {
            header('Location: /index.php');
            exit;
        }
        header('Content-Type: application/json');
        http_response_code(403);
        echo json_encode(['success' => false, 'message' => 'Your account is pending admin approval']);
        exit;
    }
    $_SESSION['teacher_id'] = $teacher->id;
    $_SESSION['teacher_name'] = $teacher->full_name;
    $_SESSION['teacher_email'] = $teacher->email;
    if (!empty($_POST)) {
        header('Location: /dashboard.php');
        exit;
    }
    header('Content-Type: application/json');
    echo json_encode(['success' => true, 'redirect' => '/dashboard.php']);
    exit;
}

if (!empty($_POST)) {
    header('Location: /index.php');
    exit;
}
header('Content-Type: application/json');
http_response_code(401);
echo json_encode(['success' => false, 'message' => 'Invalid email or password']);
exit;
?>


