<?php
session_start();

header("Content-Type: application/json");
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods: POST, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type");


if ($_SERVER['REQUEST_METHOD'] == 'OPTIONS') {
    exit(0);
}

require_once '../config/database.php';
require_once '../models/Teacher.php';

$database = new Database();
$db = $database->getConnection();

// Schema is managed externally; no auto-creation here

$teacher = new Teacher($db);

$request_method = $_SERVER['REQUEST_METHOD'];
$action = $_GET['action'] ?? '';

switch ($request_method) {
    case 'POST':
        switch ($action) {
            case 'login':
                login();
                break;
            case 'signup':
                signup();
                break;
            case 'update_profile':
                updateProfile();
                break;
            default:
                sendResponse(400, false, "Invalid action");
                break;
        }
        break;
    case 'GET':
        sendResponse(405, false, "Method not allowed");
        break;
    default:
        sendResponse(405, false, "Method not allowed");
        break;
}


function readBody() {
    $raw = file_get_contents("php://input");
    $json = json_decode($raw, true);

    if (is_array($json)) return $json;     // JSON body

    // Fallback to traditional form post
    if (!empty($_POST)) return $_POST;

    return [];
}

function login() {
    global $teacher;
    $data = readBody();

    if (empty($data['email']) || empty($data['password'])) {
        sendResponse(400, false, "Email and password are required");
        return;
    }

    $email = trim($data['email']);
    $password = $data['password'];

    $login_result = $teacher->login($email, $password);

    if ($login_result === true) {
        // Save session for server-side protection
        $_SESSION['teacher_id'] = $teacher->id;
        $_SESSION['teacher_name'] = $teacher->full_name;
        $_SESSION['teacher_email'] = $teacher->email;

        $response_data = [
            'teacher' => [
                'id' => $teacher->id,
                'full_name' => $teacher->full_name,
                'email' => $teacher->email,
                'approved' => (int)$teacher->approved
            ],
            'redirect' => '/dashboard.php'
        ];
        sendResponse(200, true, "Login successful", $response_data);
    } elseif ($login_result === "pending_approval") {
        sendResponse(403, false, "Your account is pending admin approval");
    } else {
        sendResponse(401, false, "Invalid email or password");
    }
}

function sendResponse($status_code, $success, $message, $data = null) {
    http_response_code($status_code);
    
    $response = [
        'success' => $success,
        'message' => $message
    ];
    
    if ($data !== null) {
        $response['data'] = $data;
    }
    
    echo json_encode($response);
    exit;
}

function signup() {
    global $teacher, $db;
    
    $data = readBody();
    
    if (empty($data['full_name']) || empty($data['email']) || empty($data['password'])) {
        sendResponse(400, false, 'Full name, email, and password are required');
        return;
    }
    
    $full_name = trim($data['full_name']);
    $email = trim($data['email']);
    $password = $data['password'];
    
    // Check if email already exists
    if ($teacher->emailExists($email)) {
        sendResponse(409, false, 'Email already exists');
        return;
    }
    
    // Create new teacher (pending approval)
    $teacher->full_name = $full_name;
    $teacher->email = $email;
    $teacher->password = $password; // Let Teacher::create() handle hashing
    $teacher->approved = 0; // Pending approval
    
    if ($teacher->create()) {
        sendResponse(201, true, 'Account created successfully. Please wait for admin approval.', [
            'teacher_id' => $teacher->id
        ]);
    } else {
        sendResponse(500, false, 'Failed to create account');
    }
}

function updateProfile() {
    global $teacher, $db;
    
    if (!isset($_SESSION['teacher_id'])) {
        sendResponse(401, false, 'Not authenticated');
        return;
    }
    
    $data = readBody();
    
    if (empty($data['full_name']) || empty($data['email'])) {
        sendResponse(400, false, 'Full name and email are required');
        return;
    }
    
    $teacher_id = $_SESSION['teacher_id'];
    $full_name = trim($data['full_name']);
    $email = trim($data['email']);
    
    // Check if email is already taken by another teacher
    $stmt = $db->prepare("SELECT id FROM teachers WHERE email = ? AND id != ?");
    $stmt->execute([$email, $teacher_id]);
    if ($stmt->rowCount() > 0) {
        sendResponse(409, false, 'Email already exists');
        return;
    }
    
    // Update teacher profile
    $stmt = $db->prepare("UPDATE teachers SET full_name = ?, email = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?");
    if ($stmt->execute([$full_name, $email, $teacher_id])) {
        // Update session data
        $_SESSION['teacher_name'] = $full_name;
        $_SESSION['teacher_email'] = $email;
        
        sendResponse(200, true, 'Profile updated successfully');
    } else {
        sendResponse(500, false, 'Failed to update profile');
    }
}
?>
