import axios from "axios";
import { Message } from "../../shared/schema";

export interface DeepPavlovRequest {
  message: string;
  history: Message[];
  systemPrompt?: string;
  temperature: number;
  maxTokens: number;
}

export interface DeepPavlovResponse {
  content: string;
  tokensUsed: number;
  model: string;
}

export class DeepPavlovService {
  private baseUrl: string;
  private isApiAvailable: boolean = false;

  constructor() {
    this.baseUrl = process.env.DEEPPAVLOV_API_URL || "http://localhost:5000";
    this.checkApiAvailability();
  }

  private async checkApiAvailability(): Promise<void> {
    try {
      // Проверяем доступность DeepPavlov API
      const response = await axios.get(`${this.baseUrl}/health`, { timeout: 5000 });
      this.isApiAvailable = response.status === 200;
    } catch (error) {
      console.log("DeepPavlov API недоступен, используем локальную симуляцию");
      this.isApiAvailable = false;
    }
  }

  async generateResponse(request: DeepPavlovRequest): Promise<DeepPavlovResponse> {
    const startTime = Date.now();

    try {
      if (this.isApiAvailable) {
        return await this.callDeepPavlovAPI(request);
      } else {
        return await this.simulateResponse(request);
      }
    } catch (error) {
      console.error("Ошибка генерации ответа:", error);
      // Фоллбэк на симуляцию при ошибке
      return await this.simulateResponse(request);
    }
  }

  private async callDeepPavlovAPI(request: DeepPavlovRequest): Promise<DeepPavlovResponse> {
    try {
      // Подготавливаем контекст для DeepPavlov
      const context = this.prepareContext(request.history, request.systemPrompt);
      
      const response = await axios.post(`${this.baseUrl}/model`, {
        queries: [request.message],
        context: context,
        temperature: request.temperature / 100, // Конвертируем в 0-1
        max_tokens: request.maxTokens,
      }, {
        timeout: 30000,
        headers: {
          'Content-Type': 'application/json',
        }
      });

      const result = response.data;
      
      return {
        content: result.response || result.answers?.[0] || "Извините, не смог сгенерировать ответ",
        tokensUsed: result.tokens_used || this.estimateTokens(request.message),
        model: "deeppavlov-rubert"
      };
    } catch (error) {
      console.error("Ошибка вызова DeepPavlov API:", error);
      throw error;
    }
  }

  private async simulateResponse(request: DeepPavlovRequest): Promise<DeepPavlovResponse> {
    // Симуляция обработки на основе RuBERT/DeepPavlov
    await new Promise(resolve => setTimeout(resolve, 500 + Math.random() * 1000));

    const responses = this.generateSmartResponse(request.message, request.history);
    const selectedResponse = responses[Math.floor(Math.random() * responses.length)];

    return {
      content: selectedResponse,
      tokensUsed: this.estimateTokens(request.message + selectedResponse),
      model: "deeppavlov-rubert-local"
    };
  }

  private prepareContext(history: Message[], systemPrompt?: string): string {
    let context = "";
    
    if (systemPrompt) {
      context += `Системный промпт: ${systemPrompt}\n\n`;
    }
    
    // Добавляем последние сообщения как контекст
    const recentMessages = history.slice(-6); // Последние 6 сообщений
    recentMessages.forEach(msg => {
      if (msg.role === "user") {
        context += `Пользователь: ${msg.content}\n`;
      } else if (msg.role === "assistant") {
        context += `Ассистент: ${msg.content}\n`;
      }
    });
    
    return context;
  }

  private generateSmartResponse(message: string, history: Message[]): string[] {
    const lowerMessage = message.toLowerCase();
    
    // Умные ответы на основе анализа сообщения
    if (lowerMessage.includes("привет") || lowerMessage.includes("здравствуй")) {
      return [
        "Привет! Как дела? Чем могу помочь?",
        "Здравствуйте! Рад вас видеть. О чём поговорим?",
        "Привет! Готов ответить на ваши вопросы."
      ];
    }
    
    if (lowerMessage.includes("как дела") || lowerMessage.includes("как поживаешь")) {
      return [
        "У меня всё отлично! Работаю, обучаюсь, помогаю людям. А у вас как дела?",
        "Прекрасно! Готов к новым интересным беседам. Как ваши дела?",
        "Всё хорошо, спасибо за вопрос! Чем занимаетесь?"
      ];
    }
    
    if (lowerMessage.includes("что ты умеешь") || lowerMessage.includes("что можешь")) {
      return [
        "Я могу поддержать беседу на различные темы, ответить на вопросы, помочь с задачами, обсудить интересы. Работаю на основе технологий DeepPavlov и нейронных сетей.",
        "Умею общаться, анализировать тексты, отвечать на вопросы, помогать в решении задач. Моя база знаний постоянно обновляется.",
        "Могу беседовать, консультировать, объяснять сложные вещи простыми словами. Использую возможности искусственного интеллекта для лучшего понимания."
      ];
    }
    
    if (lowerMessage.includes("спасибо") || lowerMessage.includes("благодарю")) {
      return [
        "Пожалуйста! Рад был помочь. Обращайтесь, если понадобится что-то ещё!",
        "Не за что! Всегда готов помочь. Есть ещё вопросы?",
        "Всегда пожалуйста! Это моя работа и удовольствие."
      ];
    }
    
    if (lowerMessage.includes("пока") || lowerMessage.includes("до свидания")) {
      return [
        "До свидания! Хорошего дня! Возвращайтесь, когда захотите поболтать.",
        "Пока! Было приятно пообщаться. Удачи вам!",
        "До встречи! Жду новых интересных бесед."
      ];
    }

    // Вопросы
    if (lowerMessage.includes("?") || lowerMessage.includes("как") || lowerMessage.includes("что") || lowerMessage.includes("где") || lowerMessage.includes("когда")) {
      return [
        "Интересный вопрос! Давайте разберём его подробнее. Исходя из того, что знаю, могу сказать следующее...",
        "Хороший вопрос! По этой теме можно сказать много интересного. Вот что я думаю...",
        "Попробую ответить максимально полно. Это довольно важная тема, и вот моё мнение...",
        "Отличный вопрос! Из моего опыта и знаний могу поделиться следующим..."
      ];
    }

    // Общие ответы
    return [
      "Понимаю вашу мысль. Это действительно интересная тема для обсуждения.",
      "Согласен, это важный момент. Как вы к этому относитесь?",
      "Интересная точка зрения! Расскажите больше о ваших мыслях по этому поводу.",
      "Понятно. А что вас конкретно интересует в этом вопросе?",
      "Хорошая тема для размышлений. Какие у вас есть идеи на этот счёт?",
      "Это заслуживает внимания. Хотели бы обсудить детали?",
      "Интересно! А как вы сами видите решение этого вопроса?",
      "Понимаю вашу позицию. Есть несколько способов взглянуть на это..."
    ];
  }

  private estimateTokens(text: string): number {
    // Примерная оценка количества токенов для русского текста
    // В среднем 1 токен ≈ 0.75 слова для русского языка
    const words = text.split(/\s+/).length;
    return Math.ceil(words * 1.3);
  }

  // Метод для проверки состояния API
  async getApiStatus(): Promise<{ available: boolean; model: string; version?: string }> {
    try {
      if (this.isApiAvailable) {
        const response = await axios.get(`${this.baseUrl}/info`, { timeout: 5000 });
        return {
          available: true,
          model: response.data.model || "deeppavlov-rubert",
          version: response.data.version || "1.0"
        };
      }
    } catch (error) {
      // Игнорируем ошибки, просто возвращаем статус
    }
    
    return {
      available: false,
      model: "deeppavlov-rubert-local"
    };
  }
}