<?php
session_start();
if (!isset($_SESSION['teacher_id'])) {
    header('Location: /index.php');
    exit;
}
?>
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Dashboard - EduBook</title>
    <link rel="stylesheet" href="assets/css/dashboard.css">
    <link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&display=swap" rel="stylesheet">
    <script src="assets/js/utils.js"></script>
    <script>
        // Pass teacher data from PHP session to JavaScript
        window.teacherData = {
            id: <?php echo json_encode($_SESSION['teacher_id']); ?>,
            name: <?php echo json_encode($_SESSION['teacher_name']); ?>,
            email: <?php echo json_encode($_SESSION['teacher_email']); ?>
        };
    </script>
</head>
<body>
    <?php include __DIR__ . '/dashboard.html'; ?>
</body>
</html>


