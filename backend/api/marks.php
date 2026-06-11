<?php

header("Content-Type: application/json");
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods: GET, POST, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type");

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    exit(0);
}

require_once '../config/database.php';

$database = new Database();
$db = $database->getConnection();

$method = $_SERVER['REQUEST_METHOD'];
$action = $_GET['action'] ?? '';

switch ($method) {
    case 'GET':
        switch ($action) {
            case 'list':
                $params = [];
                $where = [];
                if (!empty($_GET['student_id'])) { $where[] = 'm.student_id = :student_id'; $params[':student_id'] = intval($_GET['student_id']); }
                if (!empty($_GET['subject_id'])) { $where[] = 'm.subject_id = :subject_id'; $params[':subject_id'] = intval($_GET['subject_id']); }
                if (!empty($_GET['year'])) { $where[] = 'm.year = :year'; $params[':year'] = intval($_GET['year']); }
                if (!empty($_GET['term'])) { $where[] = 'm.term = :term'; $params[':term'] = intval($_GET['term']); }
                if (!empty($_GET['grade'])) { $where[] = 's.grade = :grade'; $params[':grade'] = $_GET['grade']; }

                $sql = "SELECT m.id, m.student_id, m.subject_id, m.year, m.term, m.marks, m.grade_letter,
                               st.name AS student_name, st.grade AS student_grade, sub.name AS subject_name
                        FROM marks m
                        JOIN students st ON st.id = m.student_id
                        JOIN subjects sub ON sub.id = m.subject_id";
                if ($where) $sql .= ' WHERE ' . implode(' AND ', $where);
                $sql .= ' ORDER BY m.year DESC, m.term DESC, st.name ASC';
                // fix alias typo if used:
                $sql = str_replace('s.grade', 'st.grade', $sql);
                $stmt = $db->prepare($sql);
                foreach ($params as $k => $v) $stmt->bindValue($k, $v);
                $stmt->execute();
                $rows = $stmt->fetchAll(PDO::FETCH_ASSOC);
                sendResponse(200, true, 'Marks fetched', [ 'marks' => $rows ]);
                break;
            default:
                sendResponse(400, false, 'Invalid action');
        }
        break;
    case 'POST':
        $data = json_decode(file_get_contents('php://input'), true) ?? [];
        switch ($action) {
            case 'create':
                $studentId = intval($data['student_id'] ?? 0);
                $subjectId = intval($data['subject_id'] ?? 0);
                $year = intval($data['year'] ?? 0);
                $term = intval($data['term'] ?? 0);
                $marks = intval($data['marks'] ?? -1);
                if (!$studentId || !$subjectId || !$year || !$term || $marks < 0 || $marks > 100) {
                    sendResponse(400, false, 'Invalid or missing fields');
                }
                // Enforce enrollment constraint
                $enr = $db->prepare('SELECT 1 FROM enrollments WHERE student_id = :sid AND subject_id = :subid');
                $enr->execute([':sid' => $studentId, ':subid' => $subjectId]);
                if ($enr->rowCount() === 0) {
                    sendResponse(422, false, 'Student is not enrolled in this subject');
                }
                $grade = calculateGradeLetter($marks);
                // Upsert by unique (student,subject,year,term)
                $check = $db->prepare('SELECT id FROM marks WHERE student_id = :sid AND subject_id = :subid AND year = :year AND term = :term');
                $check->execute([':sid' => $studentId, ':subid' => $subjectId, ':year' => $year, ':term' => $term]);
                if ($check->rowCount() > 0) {
                    $existingId = $check->fetch(PDO::FETCH_ASSOC)['id'];
                    $stmt = $db->prepare('UPDATE marks SET marks = :marks, grade_letter = :grade_letter WHERE id = :id');
                    $ok = $stmt->execute([':marks' => $marks, ':grade_letter' => $grade, ':id' => $existingId]);
                    if ($ok) { updateStudentTotal($db, $studentId); sendResponse(200, true, 'Marks updated', [ 'id' => $existingId ]); }
                    sendResponse(500, false, 'Failed to update marks');
                } else {
                    $stmt = $db->prepare('INSERT INTO marks (student_id, subject_id, year, term, marks, grade_letter) VALUES (:sid, :subid, :year, :term, :marks, :grade)');
                    $ok = $stmt->execute([':sid' => $studentId, ':subid' => $subjectId, ':year' => $year, ':term' => $term, ':marks' => $marks, ':grade' => $grade]);
                    if ($ok) { updateStudentTotal($db, $studentId); sendResponse(201, true, 'Marks created', [ 'id' => $db->lastInsertId() ]); }
                    sendResponse(500, false, 'Failed to create marks');
                }
                break;
            case 'update':
                $id = intval($data['id'] ?? 0);
                $marks = isset($data['marks']) ? intval($data['marks']) : null;
                if (!$id || $marks === null || $marks < 0 || $marks > 100) sendResponse(400, false, 'Invalid fields');
                $grade = calculateGradeLetter($marks);
                $stmt = $db->prepare('UPDATE marks SET marks = :marks, grade_letter = :grade_letter WHERE id = :id');
                if ($stmt->execute([':marks' => $marks, ':grade_letter' => $grade, ':id' => $id])) {
                    // Find student_id to update totals
                    $s = $db->prepare('SELECT student_id FROM marks WHERE id = :id');
                    $s->execute([':id' => $id]);
                    $row = $s->fetch(PDO::FETCH_ASSOC);
                    if ($row && isset($row['student_id'])) updateStudentTotal($db, intval($row['student_id']));
                    sendResponse(200, true, 'Marks updated');
                } else {
                    sendResponse(500, false, 'Failed to update marks');
                }
                break;
            case 'delete':
                $id = intval($data['id'] ?? 0);
                if (!$id) sendResponse(400, false, 'ID is required');
                // Find student for total update after delete
                $s = $db->prepare('SELECT student_id FROM marks WHERE id = :id');
                $s->execute([':id' => $id]);
                $row = $s->fetch(PDO::FETCH_ASSOC);
                $stmt = $db->prepare('DELETE FROM marks WHERE id = :id');
                if ($stmt->execute([':id' => $id])) {
                    if ($row && isset($row['student_id'])) updateStudentTotal($db, intval($row['student_id']));
                    sendResponse(200, true, 'Marks deleted');
                } else {
                    sendResponse(500, false, 'Failed to delete marks');
                }
                break;
            default:
                sendResponse(400, false, 'Invalid action');
        }
        break;
    default:
        sendResponse(405, false, 'Method not allowed');
}

function calculateGradeLetter($marks) {
    if ($marks < 40) return 'F';
    if ($marks < 60) return 'S';
    if ($marks < 75) return 'B';
    return 'A';
}

function updateStudentTotal(PDO $db, int $studentId) {
    $stmt = $db->prepare('SELECT SUM(marks) AS total FROM marks WHERE student_id = :sid');
    $stmt->execute([':sid' => $studentId]);
    $total = (int)($stmt->fetch(PDO::FETCH_ASSOC)['total'] ?? 0);
    $upd = $db->prepare('UPDATE students SET total_marks = :total WHERE id = :sid');
    $upd->execute([':total' => $total, ':sid' => $studentId]);
}

function sendResponse($status_code, $success, $message, $data = null) {
    http_response_code($status_code);
    $response = [ 'success' => $success, 'message' => $message ];
    if ($data !== null) $response['data'] = $data;
    echo json_encode($response);
    exit;
}

?>


