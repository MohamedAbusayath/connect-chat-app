pipeline {
    agent any

    stages {
        stage('Deploy') {
            steps {
                sshagent(['app-vm-ssh']) {
                    sh 'cd ~/connect-chat-app && git pull origin main && sudo docker compose up -d --build'
                }
            }
        }
    }
}

