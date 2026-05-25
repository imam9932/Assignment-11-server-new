const express = require('express')
const cors=require('cors')
const app = express();
const dns = require('dns');
const port = 3000;
require('dotenv').config();
 


//  change DNS
dns.setServers(["1.1.1.1", "8.8.8.8"])

const admin = require('firebase-admin');
 

const decoded = Buffer.from(process.env.FB_SERVICE_KEY, 'base64').toString('utf8')
const serviceAccount = JSON.parse(decoded);

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
});




// middleware
app.use(cors())
app.use(express.json());

// jwt middlewares
const verifyJWT = async (req, res, next) => {
  const token = req?.headers?.authorization?.split(' ')[1]
  // console.log(token)
  if (!token) return res.status(401).send({ message: 'Unauthorized Access!' })
  try {
    const decoded = await admin.auth().verifyIdToken(token)
    req.tokenEmail = decoded.email
   
    next()
  } catch (err) {
    console.log(err)
    return res.status(401).send({ message: 'Unauthorized Access!', err })
  }
}


const { MongoClient, ServerApiVersion, ObjectId } = require('mongodb');
const { on } = require('cluster');
const uri = `mongodb+srv://${process.env.DB_USER}:${process.env.DB_PASS}@cluster0.msoxyyg.mongodb.net/?appName=Cluster0`;

// Create a MongoClient with a MongoClientOptions object to set the Stable API version
const client = new MongoClient(uri, {
  serverApi: {
    version: ServerApiVersion.v1,
    strict: true,
    deprecationErrors: true,
  }
});

const stripe = require('stripe')(process.env.STRIPE_SECRET_2);

 



 
async function run() {
  try {

    const db=client.db('tikitalidb');
    const ticketsCollection=db.collection('tickets');
    const usersCollection=db.collection('users');
    const bookingDataCollection=db.collection('bookingData');
    const paymentCollection=db.collection('payments')


 const verifyAdmin = async (req, res, next) => {
      const email = req.decoded_email;
      const query = { email };
      const user = await usersCollection.findOne(query);

      if (!user || user.role !== 'admin') {
        return res.status(403).send({ message: 'forbidden access' })
      }
      next()
    };
    

// save ticket to the db
app.post('/tickets',async(req,res)=>{
  const ticketsData=req.body;
  ticketsData.status='pending'
   
  console.log(ticketsData);
  const result=await ticketsCollection.insertOne(ticketsData);
  res.send(result);
});

// get tickets from db (only by email)
app.get('/my-added-tickets/:email',async(req,res)=>{
const email=req.params.email;

const result=await ticketsCollection.find({'vendor.email':email}).toArray();
res.send(result);
});

 // get tickets from db (all)
    app.get('/tickets',async(req,res)=>{
     const query={};
     const result=await ticketsCollection.find(query).toArray();
     res.send(result);
    }
    );

    // get accepted ticket from db
    app.get('/tickets/accepted',async(req,res)=>{
      const searchText=req.query.searchText;
      const sortPrice=req.query.sortPrice;
      const query={
        status:'accepted'
      };

      // search condition
      if(searchText){
        query.$or=[
          {
            fromLocation:{$regex:searchText,$options:'i'}
          },
          {
            toLocation:{$regex:searchText,$options:'i'}
          },
        ]
      }

      // price sorting
      let sort={};
      if(sortPrice==='low'){
        sort={price:1};
      }
      else if(sortPrice==='high'){
        sort={price:-1}
      }

      // const sort={sort:{date:-1}}
      const result=(await ticketsCollection.find(query).sort(sort).toArray());
      res.send(result);
    })
    // get accepted ticket from db for latest section
    app.get('/tickets/latest',async(req,res)=>{
       const limit=parseInt(req.query.limit) || 9;
      const sort={sort:{date:-1}}
      const result=(await ticketsCollection.find({status:"accepted"},sort).limit(limit).toArray());
      res.send(result);
    })

    // get advertised ticket from db
    app.get('/tickets/isAdvertise',async(req,res)=>{
      const limit=parseInt(req.query.limit) || 6;
      const result=(await ticketsCollection.find({isAdvertise:true}).limit(limit).toArray());
      res.send(result);
    })

    // get ticket by id from db
    app.get('/ticket/:id',async(req,res)=>{
      const id=req.params.id;
     const cursor={_id:new ObjectId(id)}
      const result=await ticketsCollection.findOne(cursor)
      res.send(result);
    })


    // update tickets status
app.patch('/tickets/:id/status',verifyJWT,async(req,res)=>{
  const id=req.params.id;
  const statusInfo=req.body;
  const query={_id:new ObjectId(id)}
  const updatedDOc={
    $set:{
      status:statusInfo.status
    }
  }
  const result=await ticketsCollection.updateOne(query,updatedDOc)
  res.send(result)
});

// update advertise tickets
app.patch('/tickets/:id',async(req,res)=>{
  const id=req.params.id;
  const query={_id:new ObjectId(id)}

  const updatedDOc={
    $set:{
      isAdvertise:true,
    }
  }
  const result=await ticketsCollection.updateOne(query,updatedDOc);
  res.send(result)
})

 // save or update a user in db
    app.post('/users', async (req, res) => {
      const userData = req.body
      console.log(userData);
      userData.created_at = new Date().toISOString()
      userData.last_loggedIn = new Date().toISOString()
      userData.role = 'customer'

      const query = {
        email: userData.email,
      }

      const alreadyExists = await usersCollection.findOne(query)
      console.log('User Already Exists---> ', !!alreadyExists)

      if (alreadyExists) {
        console.log('Updating user info......')
        const result = await usersCollection.updateOne(query, {
          $set: {
            last_loggedIn: new Date().toISOString(),
          },
        })
        return res.send(result)
      }

      console.log('Saving new user info......')
      const result = await usersCollection.insertOne(userData)
      res.send(result)
    }
    );


    // get user from db
    app.get('/users',async(req,res)=>{
     const query={};
     const result=await usersCollection.find(query).toArray();
     res.send(result);
    }
    )

// get a user's role
app.get('/users/role',verifyJWT,async(req,res)=>{
  const result=await usersCollection.findOne({email:req.tokenEmail})
  console.log(result);
  res.send({role:result?.role})
});


// update user role
app.patch('/users/:id/role',verifyJWT,async(req,res)=>{
  const id=req.params.id;
  const roleInfo=req.body;
  const query={_id:new ObjectId(id)}
  const updatedDOc={
    $set:{
      role:roleInfo.role
    }
  }
  const result=await usersCollection.updateOne(query,updatedDOc)
  res.send(result)
});

// save booking data
app.post('/bookingData',async(req,res)=>{
  const bookingData=req.body;
  const ticketId=bookingData.ticketId;
  const bookedQuantity=Number(bookingData.quantity)


try{
  // find ticket
  const ticket=await ticketsCollection.findOne({
    _id:new ObjectId(ticketId)
  });

  if(!ticket){
    return res.send({
      success:false,
      message:'Ticket not found'
    });
  }

  // check available quantity
  if(ticket.ticketQuantity<bookedQuantity){
    return res.send({
       success:false,
      message:'Not enough ticket'
    });
  }
}
catch(error){
  console.log(error);
  res.status(500).send({
    success:false
  })
}
 

  const newBooking={...bookingData,
    bookingTime:new Date()
  }
   
  const result=await bookingDataCollection.insertOne(newBooking);

  // reduce ticket quantity
  await ticketsCollection.updateOne({
    _id:new ObjectId(ticketId)
  },
{
  $inc:{ticketQuantity:-bookedQuantity}
}
);

  res.send({
    success:true,
    message:'Booking Completed'
  });

}

);

// get bookings-tickets by email of user
app.get('/bookingsData',async(req,res)=>{
  const email=req.query.email;
  const cursor={email};
  const result=await bookingDataCollection.find(cursor).toArray();
  res.send(result)
})


// get bookings-tickets by email of vendor
app.get('/requestedBookings',async(req,res)=>{
  const vendorEmail=req.query.vendorEmail;
 const query={vendorEmail:vendorEmail};
  const result=await bookingDataCollection.find(query).toArray();
  res.send(result)
});

 // update tickets status by vendor after booking request
app.patch('/requestedBookings/:id/status',verifyJWT,async(req,res)=>{
  const id=req.params.id;
  const statusInfo=req.body;
  const query={_id:new ObjectId(id)}
  const updatedDOc={
    $set:{
      status:statusInfo.status
    }
  }
  const result=await bookingDataCollection.updateOne(query,updatedDOc)
  res.send(result)
});


// payments related apis
app.post('/payment-checkout-session',async(req,res)=>{
  
  try{
    const paymentInfo=req.body;
    console.log('payment info :',paymentInfo)
  const amount=parseInt(paymentInfo.total_price)*100
    const session=await stripe.checkout.sessions.create(
    {
      payment_method_types:['card'],
    line_items: [
      {
        
        // price: '{{PRICE_ID}}',
        quantity: 1,
        price_data:{
          currency:'bdt',
          unit_amount:amount,
          product_data:{
            name:`Please pay for : ${paymentInfo.ticketName}`
          }
        }
       
      },
    ],
    
    mode: 'payment',
    metadata:{
// ticketId:paymentInfo.ticketId,
bookingId:paymentInfo.bookingId,
vendorEmail:paymentInfo.vendorEmail,
ticketName:paymentInfo.ticketName,
    },
     customer_email:paymentInfo.customerEmail,
    success_url: `${process.env.SITE_DOMAIN}/dashboard/payment-success?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${process.env.SITE_DOMAIN}/dashboard/payment-cancelled`,
  });

  // console.log(session);
  // console.log('metadata',session.metadata)
  res.send({url:session.url});
  }
  catch (error) {
    console.log("STRIPE ERROR:", error.message); // 👈 VERY IMPORTANT
    res.status(400).send({ error: error.message });
  }

  
  
});

// update payment status
app.patch('/payment-success',async(req,res)=>{
  const sessionId=req.query.session_id;
  // console.log('session id',sessionId);

  const session=await stripe.checkout.sessions.retrieve(sessionId);
  // console.log('session retrieve',session)

  if(session.payment_status==='paid'){
    const id=session.metadata.bookingId;
    const query={_id:new ObjectId(id)}
    const update={
      $set:{
        paymentStatus:'paid'
      }
    }
    const result=await bookingDataCollection.updateOne(query,update);

    // console.log('update result',result);

    const payment={
      amount:session.amount_total/100,
      currency:session.currency,
      customerEmail:session.customer_email,
      bookingId:session.metadata.bookingId,
      ticketName:session.metadata.ticketName,
      transactionId:session.payment_intent,
      paymentStatus:session.payment_status,
      paidAt:new Date(),
      vendorEmail:session.metadata.vendorEmail
    }

if(session.payment_status==='paid'){
  const resultPayment=await paymentCollection.insertOne(payment)
  res.send({
    success:true,
    modifyTicket:result,
    paymentInfo:resultPayment,
  transactionId:session.payment_intent,
 ticketName:session.metadata.ticketName,
vendorEmail:session.metadata.vendorEmail})

}

    
  }

  res.send({success:false})
});


// get payments list by user email
app.get('/payments',async(req,res)=>{
  const customerEmail=req.query.customerEmail;
 const query={customerEmail:customerEmail};
  const result=await paymentCollection.find(query).toArray();
  res.send(result)
});
 


app.get('/payments', async (req, res) => {
  try {
    const { vendorEmail } = req.query;

    if (!vendorEmail) {
      return res.status(400).send({ message: "vendorEmail is required" });
    }

    const query = { vendorEmail };

    const result = await paymentCollection.find(query).toArray();

    res.send(result);
  } catch (error) {
    res.status(500).send({ message: "Server error" });
  }
});




    // Connect the client to the server	(optional starting in v4.7)

    await client.connect();

    // Send a ping to confirm a successful connection
    // await client.db("admin").command({ ping: 1 });
    // console.log("Pinged your deployment. You successfully connected to MongoDB!");
  } finally {
    // Ensures that the client will close when you finish/error
    // await client.close();
  }
}
run().catch(console.dir);


app.get('/', (req, res) => {
  res.send('tik tik tiki tali')
})

app.listen(port, () => {
  console.log(`Server listening on port ${port}`)
});
 
