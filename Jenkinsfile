
pipeline {
    agent any

    stages {
        stage('Deploy') {
            steps {
                sshagent(['app-vm-ssh']) {
                    sh '''
                        ssh -o StrictHostKeyChecking=accept-new swanxa@172.16.1.4 '
                            cd /home/swanxa/connect-chat-app &&
                            git pull origin main &&
                            sudo docker compose up -d --build
                        '
                    '''
                }
            }
        }
    }
}
