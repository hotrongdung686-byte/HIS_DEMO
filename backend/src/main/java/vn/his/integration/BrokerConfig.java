package vn.his.integration;

import org.springframework.amqp.core.*;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.*;

@Configuration
@ConditionalOnProperty(name = "his.integrations-enabled", havingValue = "true")
public class BrokerConfig {

  @Bean
  TopicExchange exchange() {
    return new TopicExchange("his.events", true, false);
  }

  @Bean
  Queue queue() {
    return new Queue("his.integration", true);
  }

  @Bean
  Binding binding(Queue queue, TopicExchange exchange) {
    return BindingBuilder.bind(queue).to(exchange).with("#");
  }
}
